import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db } from '../db/db';
import { rooms, players } from '../db/schema';

const MAX_PLAYERS_PER_ROOM = 16;

@Injectable()
export class RoomsService {
  async createRoom() {
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();

    const [room] = await db
      .insert(rooms)
      .values({ code, language: 'en', status: 'waiting' })
      .returning();

    return room;
  }

  async getRoomByCode(code: string) {
    const room = await db
      .select()
      .from(rooms)
      .where(eq(rooms.code, code))
      .then((r) => r[0]);

    if (!room) throw new NotFoundException('Room not found');

    const playersInRoom = await db
      .select()
      .from(players)
      .where(eq(players.roomId, room.id));

    return { ...room, players: playersInRoom };
  }

  async joinRoom(code: string, nickname: string) {
    const room = await db
      .select()
      .from(rooms)
      .where(eq(rooms.code, code))
      .then((r) => r[0]);

    if (!room) throw new NotFoundException('Room not found');

    const existingPlayers = await db
      .select()
      .from(players)
      .where(eq(players.roomId, room.id));

    const cleanedNickname = nickname?.trim();

    if (!cleanedNickname) {
      throw new BadRequestException('Nickname is required');
    }

    const nicknameExists = existingPlayers.some(
      (player) =>
        player.nickname.trim().toLowerCase() === cleanedNickname.toLowerCase(),
    );

    if (nicknameExists) {
      throw new BadRequestException('Nickname already exists in this room');
    }

    if (existingPlayers.length >= MAX_PLAYERS_PER_ROOM) {
      throw new BadRequestException('Game is full');
    }
    const isFirstPlayer = existingPlayers.length === 0;

    const [player] = await db
      .insert(players)
      .values({
        nickname: cleanedNickname,
        roomId: room.id,
        isHost: isFirstPlayer,
      })
      .returning();

    return player;
  }

  async updatePlayerRole(playerId: number, team: string, role: string) {
    const allowedTeams = ['blue', 'green'];
    const allowedRoles = ['spymaster', 'operative'];

    if (!allowedTeams.includes(team)) {
      throw new BadRequestException('Invalid team');
    }

    if (!allowedRoles.includes(role)) {
      throw new BadRequestException('Invalid role');
    }

    const [player] = await db
      .select()
      .from(players)
      .where(eq(players.id, playerId));

    if (!player) throw new NotFoundException('Player not found');

    if (role === 'spymaster') {
      const roomPlayers = await db
        .select()
        .from(players)
        .where(eq(players.roomId, player.roomId));

      const alreadyHasSpymaster = roomPlayers.some(
        (roomPlayer) =>
          roomPlayer.team === team &&
          roomPlayer.role === 'spymaster' &&
          roomPlayer.id !== playerId,
      );

      if (alreadyHasSpymaster) {
        throw new BadRequestException('This team already has a spymaster');
      }
    }

    const [updatedPlayer] = await db
      .update(players)
      .set({ team, role })
      .where(eq(players.id, playerId))
      .returning();

    return updatedPlayer;
  }

  async kickPlayer(playerId: number) {
    const [deleted] = await db
      .delete(players)
      .where(eq(players.id, playerId))
      .returning();

    if (!deleted) throw new NotFoundException('Player not found');
    return deleted;
  }
  async resetTeams(roomCode: string) {
    const room = await this.getRoomByCode(roomCode);

    await db
      .update(players)
      .set({
        team: null,
        role: null,
      })
      .where(eq(players.roomId, room.id));

    return this.getRoomByCode(roomCode);
  }

  async randomizeTeams(roomCode: string) {
    const room = await this.getRoomByCode(roomCode);
    const roomPlayers = room.players;

    if (roomPlayers.length === 0) {
      throw new BadRequestException('No players to randomize');
    }

    const shuffledPlayers = [...roomPlayers].sort(() => Math.random() - 0.5);

    for (let i = 0; i < shuffledPlayers.length; i++) {
      await db
        .update(players)
        .set({
          team: i % 2 === 0 ? 'blue' : 'green',
          role: i % 2 === 0 ? 'spymaster' : 'operative',
        })
        .where(eq(players.id, shuffledPlayers[i].id));
    }

    return this.getRoomByCode(roomCode);
  }
  async leaveRoom(playerId: number) {
    const [leavingPlayer] = await db
      .select()
      .from(players)
      .where(eq(players.id, playerId));

    if (!leavingPlayer) {
      throw new NotFoundException('Player not found');
    }

    const roomId = leavingPlayer.roomId;
    const wasHost = leavingPlayer.isHost;

    await db.delete(players).where(eq(players.id, playerId));

    const remainingPlayers = await db
      .select()
      .from(players)
      .where(eq(players.roomId, roomId));

    if (remainingPlayers.length === 0) {
      await db.delete(rooms).where(eq(rooms.id, roomId));
      return {
        roomDeleted: true,
        players: [],
        leftPlayer: leavingPlayer,
      };
    }

    if (wasHost) {
      await db
        .update(players)
        .set({ isHost: true })
        .where(eq(players.id, remainingPlayers[0].id));
    }

    const [room] = await db.select().from(rooms).where(eq(rooms.id, roomId));

    const updatedPlayers = await db
      .select()
      .from(players)
      .where(eq(players.roomId, roomId));

    return {
      ...room,
      roomDeleted: false,
      players: updatedPlayers,
      leftPlayer: leavingPlayer,
    };
  }
}
