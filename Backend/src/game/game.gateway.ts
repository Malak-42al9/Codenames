import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { ForbiddenException } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { GameService } from './game.service';
import { RoomsService } from '../rooms/rooms.service';

interface JoinRoomPayload {
  roomCode: string;
  playerId: number;
  nickname: string;
}

interface StartGamePayload {
  roomCode: string;
  playerId: number;
  language?: string;
}

interface SubmitCluePayload {
  roomCode: string;
  clue: string;
  clueNumber: number;
  playerId: number;
}

interface RevealCardPayload {
  roomCode: string;
  cardId: number;
  playerId: number;
}

interface EndTurnPayload {
  roomCode: string;
  playerId: number;
}

interface RestartGamePayload {
  roomCode: string;
  playerId: number;
  language?: string;
}

interface TimerState {
  timerEnabled: boolean;
  timerValue: number;
  timerRunning: boolean;
  startedAt: number | null;
}

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class GameGateway implements OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private socketMeta = new Map<
    string,
    { roomCode: string; playerId: number; nickname: string }
  >();

  private playerSockets = new Map<string, Set<string>>();
  private timerStates = new Map<string, TimerState>();
  private timerExpireLocks = new Set<string>();

  private getPlayerSocketKey(roomCode: string, playerId: number) {
    return `${roomCode}:${playerId}`;
  }

  private addPlayerSocket(
    roomCode: string,
    playerId: number,
    socketId: string,
  ) {
    const key = this.getPlayerSocketKey(roomCode, playerId);
    const sockets = this.playerSockets.get(key) ?? new Set<string>();
    const alreadyConnected = sockets.size > 0;

    sockets.add(socketId);
    this.playerSockets.set(key, sockets);

    return alreadyConnected;
  }

  private removePlayerSocket(
    roomCode: string,
    playerId: number,
    socketId: string,
  ) {
    const key = this.getPlayerSocketKey(roomCode, playerId);
    const sockets = this.playerSockets.get(key);

    if (!sockets) return;

    sockets.delete(socketId);

    if (sockets.size === 0) {
      this.playerSockets.delete(key);
    }
  }

  private removeAllPlayerSockets(roomCode: string, playerId: number) {
    this.playerSockets.delete(this.getPlayerSocketKey(roomCode, playerId));
  }

  private getTimerState(roomCode: string, fallbackTimerValue = 60): TimerState {
    const existingState = this.timerStates.get(roomCode);

    if (existingState) return existingState;

    const initialState: TimerState = {
      timerEnabled: false,
      timerValue: fallbackTimerValue,
      timerRunning: false,
      startedAt: null,
    };

    this.timerStates.set(roomCode, initialState);
    return initialState;
  }

  private getRemainingTime(timerState: TimerState) {
    if (!timerState.timerRunning || !timerState.startedAt) {
      return timerState.timerValue;
    }

    const elapsedSeconds = Math.floor((Date.now() - timerState.startedAt) / 1000);
    return Math.max(timerState.timerValue - elapsedSeconds, 0);
  }

  private resetTimerState(roomCode: string, timerValue?: number) {
    const timerState = this.getTimerState(roomCode, timerValue ?? 60);
    const nextTimerValue = Number(timerValue || timerState.timerValue || 60);

    timerState.timerValue = nextTimerValue;
    timerState.timerRunning = false;
    timerState.startedAt = null;

    this.server.to(roomCode).emit('timer_reset', {
      timeLeft: nextTimerValue,
      timerValue: nextTimerValue,
    });
  }

  private async assertActiveTimerController(roomCode: string, playerId: number) {
    const room = await this.assertPlayerInRoom(roomCode, playerId, 'control the timer');
    const game = await this.gameService.getGame(roomCode);
    const player = room.players.find((roomPlayer) => roomPlayer.id === playerId);

    const isCurrentTeam = player?.team === game.currentTurn;
    const isClueController = game.turnPhase === 'clue' && player?.role === 'spymaster';
    const isRevealController = game.turnPhase === 'reveal' && player?.role === 'operative';

    if (!isCurrentTeam || (!isClueController && !isRevealController)) {
      throw new ForbiddenException('Only the current active player can control the timer');
    }

    return { room, game, player };
  }

  constructor(
    private readonly gameService: GameService,
    private readonly roomsService: RoomsService,
  ) {}

  @SubscribeMessage('join_room')
  async handleJoinRoom(
    @MessageBody() payload: JoinRoomPayload,
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, playerId, nickname } = payload;
    const alreadyConnected = this.addPlayerSocket(
      roomCode,
      playerId,
      client.id,
    );

    client.join(roomCode);
    this.socketMeta.set(client.id, { roomCode, playerId, nickname });

    try {
      const room = await this.roomsService.getRoomByCode(roomCode);
      client.emit('room_update', room);

      try {
        const game = await this.getOrCreateGame(roomCode);
        client.emit('game_update', game);
      } catch (err) {
        client.emit('error', err.message ?? 'Failed to load game');
      }

      if (!alreadyConnected) {
        client.to(roomCode).emit('player_joined', { playerId, nickname });
      }
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to join room');
    }
  }

  @SubscribeMessage('leave_room')
  async handleLeaveRoom(
    @MessageBody()
    payload: { roomCode: string; playerId: number; nickname: string },
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, playerId, nickname } = payload;
    client.leave(roomCode);
    this.socketMeta.delete(client.id);
    this.removeAllPlayerSockets(roomCode, playerId);

    client.to(roomCode).emit('player_left', { playerId, nickname });

    try {
      const room = await this.roomsService.getRoomByCode(roomCode);
      this.server.to(roomCode).emit('room_update', room);
    } catch {}
  }

  @SubscribeMessage('start_game')
  async handleStartGame(
    @MessageBody() payload: StartGamePayload,
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, playerId, language = 'en' } = payload;

    try {
      await this.assertHost(roomCode, playerId, 'start the game');

      const game = await this.gameService.startGame(roomCode, language);
      this.server.to(roomCode).emit('game_update', game);
      this.resetTimerState(roomCode);
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to start game');
    }
  }

  @SubscribeMessage('submit_clue')
  async handleSubmitClue(
    @MessageBody() payload: SubmitCluePayload,
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, clue, clueNumber } = payload;

    try {
      const { roomCode, clue, clueNumber, playerId } = payload;

      const game = await this.gameService.submitClue(
        roomCode,
        playerId,
        clue,
        clueNumber,
      );

      this.server.to(roomCode).emit('clue_submitted', { clue, clueNumber });
      this.server.to(roomCode).emit('game_update', game);
      this.resetTimerState(roomCode);
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to submit clue');
    }
  }

  @SubscribeMessage('reveal_card')
  async handleRevealCard(
    @MessageBody() payload: RevealCardPayload,
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, cardId, playerId } = payload;

    try {
      const result = await this.gameService.revealCard(
        roomCode,
        cardId,
        playerId,
      );

      this.server.to(roomCode).emit('card_revealed', {
        cardId,
        cardType: result.revealedCard.type,
        outcome: result.outcome,
        turnSwitched: result.turnSwitched,
      });

      this.server.to(roomCode).emit('game_update', result.game);

      if (result.gameOver) {
        this.server.to(roomCode).emit('game_over', {
          winnerTeam: result.winnerTeam,
          reason: result.outcome === 'assassin' ? 'assassin' : 'all_cards',
        });
        this.resetTimerState(roomCode);
      } else if (result.turnSwitched) {
        this.server.to(roomCode).emit('turn_switched', {
          currentTurn: result.game.currentTurn,
          turnPhase: result.game.turnPhase,
        });
        this.resetTimerState(roomCode);
      }
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to reveal card');
    }
  }

  @SubscribeMessage('end_turn')
  async handleEndTurn(
    @MessageBody() payload: EndTurnPayload,
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode } = payload;

    try {
      const game = await this.gameService.endTurn(roomCode);

      this.server.to(roomCode).emit('turn_switched', {
        currentTurn: game.currentTurn,
        turnPhase: game.turnPhase,
      });
      this.server.to(roomCode).emit('game_update', game);
      this.resetTimerState(roomCode);
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to end turn');
    }
  }

  @SubscribeMessage('kick_player')
  async handleKickPlayer(
    @MessageBody()
    payload: { roomCode: string; playerId: number; kickedPlayerId: number },
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, playerId, kickedPlayerId } = payload;

    try {
      await this.assertHost(roomCode, playerId, 'kick players');

      const kicked = await this.roomsService.kickPlayer(kickedPlayerId);

      this.server.to(roomCode).emit('player_kicked', {
        playerId: kickedPlayerId,
        nickname: kicked.nickname,
      });

      const room = await this.roomsService.getRoomByCode(roomCode);
      this.server.to(roomCode).emit('room_update', room);
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to kick player');
    }
  }

  @SubscribeMessage('leave_game_room')
  async handleLeaveGameRoom(
    @MessageBody() payload: { roomCode: string; playerId: number },
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, playerId } = payload;

    try {
      const result = await this.roomsService.leaveRoom(playerId);

      client.leave(roomCode);
      this.socketMeta.delete(client.id);
      this.removeAllPlayerSockets(roomCode, playerId);

      client.to(roomCode).emit('player_left', {
        playerId,
        nickname: result.leftPlayer?.nickname,
      });

      if (!result.roomDeleted) {
        this.server.to(roomCode).emit('room_update', result);
      }

      client.emit('left_room', { success: true });
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to leave room');
    }
  }

  @SubscribeMessage('refresh_room')
  async handleRefreshRoom(
    @MessageBody() payload: { roomCode: string },
    @ConnectedSocket() client: Socket,
  ) {
    try {
      const room = await this.roomsService.getRoomByCode(payload.roomCode);
      this.server.to(payload.roomCode).emit('room_update', room);
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to refresh room');
    }
  }
  @SubscribeMessage('get_game')
  async handleGetGame(
    @MessageBody() payload: { roomCode: string; playerId: number },
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, playerId } = payload;

    try {
      await this.assertPlayerInRoom(roomCode, playerId, 'load the game');

      const game = await this.getOrCreateGame(roomCode);
      client.emit('game_update', game);
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to load game');
    }
  }

  @SubscribeMessage('request_game_state')
  async handleRequestGameState(
    @MessageBody() payload: { roomCode: string; playerId: number },
    @ConnectedSocket() client: Socket,
  ) {
    return this.handleGetGame(payload, client);
  }

  @SubscribeMessage('reset_teams')
  async handleResetTeams(
    @MessageBody() payload: { roomCode: string; playerId: number },
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, playerId } = payload;

    try {
      await this.assertHost(roomCode, playerId, 'reset teams');

      const room = await this.roomsService.resetTeams(roomCode);

      this.server.to(roomCode).emit('room_update', room);
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to reset teams');
    }
  }

  @SubscribeMessage('randomize_teams')
  async handleRandomizeTeams(
    @MessageBody() payload: { roomCode: string; playerId: number },
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, playerId } = payload;

    try {
      await this.assertHost(roomCode, playerId, 'randomize teams');

      const room = await this.roomsService.randomizeTeams(roomCode);

      this.server.to(roomCode).emit('room_update', room);
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to randomize teams');
    }
  }

  @SubscribeMessage('restart_game')
  async handleRestartGame(
    @MessageBody() payload: RestartGamePayload,
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, playerId, language = 'en' } = payload;

    try {
      const currentGame = await this.gameService.getGame(roomCode);

      const room = currentGame.gameOver
        ? await this.assertPlayerInRoom(
            roomCode,
            playerId,
            'restart after game over',
          )
        : await this.assertHost(roomCode, playerId, 'restart the game');

      const player = room.players.find(
        (roomPlayer) => roomPlayer.id === playerId,
      );

      // Only the host can change the board/card language. If a non-host
      // restarts after game over, keep the current room/game language.
      const nextLanguage = player?.isHost
        ? language
        : currentGame.cardWordsLanguage || currentGame.language || 'en';

      // Restart the board first.
      const game = await this.gameService.restartGame(roomCode, nextLanguage);

      // Reset teams/roles as part of the same restart event.
      // This is important because reset_teams is host-only, but restart after
      // game over is allowed for any player in the room.
      const updatedRoom = await this.roomsService.resetTeams(roomCode);

      // Broadcast both states so every client clears the old roles immediately.
      this.server.to(roomCode).emit('game_update', game);
      this.server.to(roomCode).emit('room_update', updatedRoom);

      this.resetTimerState(roomCode);
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to restart game');
    }
  }

  @SubscribeMessage('start_timer')
  async handleStartTimer(
    @MessageBody()
    payload: {
      roomCode: string;
      playerId: number;
      timeLeft: number;
      timerValue: number;
    },
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, playerId, timerValue } = payload;

    try {
      await this.assertActiveTimerController(roomCode, playerId);

      const timerState = this.getTimerState(roomCode, timerValue);

      if (!timerState.timerEnabled) {
        throw new ForbiddenException('Timer is disabled');
      }

      if (timerState.timerRunning) {
        client.emit('timer_started', {
          timeLeft: this.getRemainingTime(timerState),
          timerValue: timerState.timerValue,
        });
        return;
      }

      const nextTimerValue = Number(timerValue || timerState.timerValue || 60);

      timerState.timerValue = nextTimerValue;
      timerState.timerRunning = true;
      timerState.startedAt = Date.now();

      this.server.to(roomCode).emit('timer_started', {
        timeLeft: nextTimerValue,
        timerValue: nextTimerValue,
      });
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to start timer');
    }
  }

  @SubscribeMessage('reset_timer')
  async handleResetTimer(
    @MessageBody()
    payload: {
      roomCode: string;
      playerId: number;
      timeLeft: number;
      timerValue: number;
    },
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, playerId, timerValue } = payload;

    try {
      const room = await this.assertPlayerInRoom(roomCode, playerId, 'reset the timer');
      const player = room.players.find((roomPlayer) => roomPlayer.id === playerId);

      try {
        await this.assertActiveTimerController(roomCode, playerId);
      } catch (err) {
        if (!player?.isHost) throw err;
      }

      this.resetTimerState(roomCode, timerValue);
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to reset timer');
    }
  }

  @SubscribeMessage('update_timer_settings')
  async handleUpdateTimerSettings(
    @MessageBody()
    payload: {
      roomCode: string;
      playerId: number;
      timerEnabled: boolean;
      timerValue: number;
    },
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, playerId, timerEnabled, timerValue } = payload;

    try {
      await this.assertHost(roomCode, playerId, 'update timer settings');

      const timerState = this.getTimerState(roomCode, timerValue);

      if (timerState.timerRunning) {
        throw new ForbiddenException('Timer settings cannot be changed while the timer is running');
      }

      const nextTimerValue = Number(timerValue || timerState.timerValue || 60);

      timerState.timerEnabled = Boolean(timerEnabled);
      timerState.timerValue = nextTimerValue;
      timerState.timerRunning = false;
      timerState.startedAt = null;

      this.server.to(roomCode).emit('timer_settings_updated', {
        timerEnabled: timerState.timerEnabled,
        timerValue: nextTimerValue,
      });

      this.server.to(roomCode).emit('timer_reset', {
        timeLeft: nextTimerValue,
        timerValue: nextTimerValue,
      });
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to update timer settings');
    }
  }

  @SubscribeMessage('timer_expired')
  async handleTimerExpired(
    @MessageBody() payload: { roomCode: string; playerId: number; timerValue?: number },
    @ConnectedSocket() client: Socket,
  ) {
    const { roomCode, playerId, timerValue } = payload;

    if (this.timerExpireLocks.has(roomCode)) return;

    try {
      await this.assertPlayerInRoom(roomCode, playerId, 'end the turn by timer');

      const timerState = this.getTimerState(roomCode, timerValue ?? 60);

      if (!timerState.timerRunning) return;

      this.timerExpireLocks.add(roomCode);
      timerState.timerRunning = false;
      timerState.startedAt = null;

      const game = await this.gameService.endTurn(roomCode);

      this.server.to(roomCode).emit('turn_switched', {
        currentTurn: game.currentTurn,
        turnPhase: game.turnPhase,
      });

      this.server.to(roomCode).emit('game_update', game);
      this.resetTimerState(roomCode, timerState.timerValue);
    } catch (err) {
      client.emit('error', err.message ?? 'Failed to end turn by timer');
    } finally {
      this.timerExpireLocks.delete(roomCode);
    }
  }

  private async getOrCreateGame(roomCode: string) {
    try {
      return await this.gameService.getGame(roomCode);
    } catch {
      // Create the board on first access so QR/link players can see cards
      // even if the host has not opened the game page yet.
      return await this.gameService.startGame(roomCode, 'en');
    }
  }

  private async assertPlayerInRoom(
    roomCode: string,
    playerId: number,
    action: string,
  ) {
    if (!playerId) {
      throw new ForbiddenException(`Only room players can ${action}`);
    }

    const room = await this.roomsService.getRoomByCode(roomCode);
    const player = room.players.find(
      (roomPlayer) => roomPlayer.id === playerId,
    );

    if (!player) {
      throw new ForbiddenException(`Only room players can ${action}`);
    }

    return room;
  }

  private async assertHost(roomCode: string, playerId: number, action: string) {
    if (!playerId) {
      throw new ForbiddenException(`Only the host can ${action}`);
    }

    const room = await this.roomsService.getRoomByCode(roomCode);
    const player = room.players.find(
      (roomPlayer) => roomPlayer.id === playerId,
    );

    if (!player || !player.isHost) {
      throw new ForbiddenException(`Only the host can ${action}`);
    }

    return room;
  }

  handleDisconnect(client: Socket) {
    const meta = this.socketMeta.get(client.id);
    if (!meta) return;

    const { roomCode, playerId } = meta;
    this.socketMeta.delete(client.id);
    this.removePlayerSocket(roomCode, playerId, client.id);

  }
}
