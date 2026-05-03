import { useEffect, useRef, useState, useCallback } from "react";
import { io } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:3000";

export function useSocket(roomCode, playerId, nickname) {
  const socketRef = useRef(null);

  const [connected, setConnected] = useState(false);
  const [game, setGame] = useState(null);
  const [players, setPlayers] = useState([]);

  const listenersRef = useRef({
    onCardRevealed: null,
    onGameOver: null,
    onTurnSwitched: null,
    onPlayerJoined: null,
    onPlayerLeft: null,
    onError: null,
    onClueSubmitted: null,
    onTimerStarted: null,
    onTimerReset: null,
    onTimerSettingsUpdated: null,
  });

  const processedCardRevealsRef = useRef(new Set());
  const requestedGameStateRef = useRef(false);
  const requestGameStateTimerRef = useRef(null);

  const emit = useCallback((event, payload) => {
    socketRef.current?.emit(event, payload);
  }, []);

  const requestCurrentGameState = useCallback(
    (language = "en") => {
      if (!roomCode || !playerId) return;

      emit("get_game", {
        roomCode,
        playerId,
      });

      emit("request_game_state", {
        roomCode,
        playerId,
      });
    },
    [emit, roomCode, playerId],
  );

  useEffect(() => {
    if (!roomCode || !playerId || !nickname) return;

    const socket = io(SOCKET_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 800,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      requestedGameStateRef.current = false;

      socket.emit("join_room", {
        roomCode,
        playerId,
        nickname,
      });
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    socket.on("room_update", (room) => {
      setPlayers(room.players ?? []);

      if (room?.game) {
        setGame(room.game);
      }

      const hasCardsInRoom =
        Array.isArray(room?.game?.cards) && room.game.cards.length === 25;

      if (!hasCardsInRoom && !requestedGameStateRef.current) {
        requestedGameStateRef.current = true;

        if (requestGameStateTimerRef.current) {
          clearTimeout(requestGameStateTimerRef.current);
        }

        requestGameStateTimerRef.current = window.setTimeout(() => {
          requestCurrentGameState("en");
        }, 250);
      }
    });

    socket.on("game_update", (updatedGame) => {
      setGame(updatedGame);

      const hasCards =
        Array.isArray(updatedGame?.cards) && updatedGame.cards.length === 25;

      if (hasCards) {
        requestedGameStateRef.current = false;

        if (requestGameStateTimerRef.current) {
          clearTimeout(requestGameStateTimerRef.current);
          requestGameStateTimerRef.current = null;
        }
      } else {
        console.warn(
          "Game update received without 25 cards. Backend should send the current game cards.",
        );
      }

      if (
        Array.isArray(updatedGame?.cards) &&
        updatedGame.cards.length > 0 &&
        updatedGame.cards.every((card) => !card.revealed)
      ) {
        processedCardRevealsRef.current.clear();
      }
    });

    socket.on("card_revealed", (data) => {
      const rawCardId = data.cardId ?? data.id ?? data.card?.id;
      const cardId = Number(rawCardId);
      const revealedType = data.cardType || data.type || data.card?.type;

      let shouldPlayRevealSound = true;

      setGame((currentGame) => {
        if (!currentGame?.cards || !cardId) {
          shouldPlayRevealSound = false;
          return currentGame;
        }

        const targetCard = currentGame.cards.find(
          (card) => Number(card.id) === cardId,
        );

        if (!targetCard) {
          shouldPlayRevealSound = false;
          return currentGame;
        }

        if (targetCard.revealed) {
          shouldPlayRevealSound = false;
          return currentGame;
        }

        return {
          ...currentGame,
          cards: currentGame.cards.map((card) =>
            Number(card.id) === cardId
              ? {
                  ...card,
                  revealed: true,
                  type: revealedType || card.type,
                }
              : card,
          ),
        };
      });

      queueMicrotask(() => {
        if (!shouldPlayRevealSound) return;

        listenersRef.current.onCardRevealed?.({
          ...data,
          cardId,
          cardType: revealedType,
        });
      });
    });

    socket.on("clue_submitted", (data) => {
      listenersRef.current.onClueSubmitted?.(data);
    });

    socket.on("turn_switched", (data) => {
      setGame((currentGame) => {
        if (!currentGame) return currentGame;

        return {
          ...currentGame,
          currentTurn: data.currentTurn ?? currentGame.currentTurn,
          turnPhase: data.turnPhase ?? currentGame.turnPhase,
          clue: null,
          clueNumber: null,
        };
      });

      listenersRef.current.onTurnSwitched?.(data);
    });

    socket.on("game_over", (data) => {
      setGame((currentGame) => {
        if (!currentGame) return currentGame;

        return {
          ...currentGame,
          gameOver: true,
          winnerTeam: data.winnerTeam ?? currentGame.winnerTeam,
        };
      });

      listenersRef.current.onGameOver?.(data);
    });

    socket.on("player_joined", (data) => {
      listenersRef.current.onPlayerJoined?.(data);
    });

    socket.on("player_left", (data) => {
      listenersRef.current.onPlayerLeft?.(data);
    });

    socket.on("player_kicked", (data) => {
      if (String(data.playerId) === String(playerId)) {
        alert("You have been kicked from the room.");
        window.location.href = "/";
      }

      listenersRef.current.onPlayerLeft?.(data);
    });

    socket.on("left_room", () => {
      sessionStorage.removeItem("playerId");
      sessionStorage.removeItem("roomCode");
      window.location.href = "/";
    });

    socket.on("timer_started", (data) => {
      listenersRef.current.onTimerStarted?.(data);
    });

    socket.on("timer_reset", (data) => {
      listenersRef.current.onTimerReset?.(data);
    });

    socket.on("timer_settings_updated", (data) => {
      listenersRef.current.onTimerSettingsUpdated?.(data);
    });

    socket.on("error", (message) => {
      console.error("[Socket error]", message);
      listenersRef.current.onError?.(message);
    });

    return () => {
      if (requestGameStateTimerRef.current) {
        clearTimeout(requestGameStateTimerRef.current);
        requestGameStateTimerRef.current = null;
      }

      socket.disconnect();
    };
  }, [roomCode, playerId, nickname, requestCurrentGameState]);

  const actions = {
    startGame: (language = "en") =>
      emit("start_game", {
        roomCode,
        language,
        playerId,
        timerEnabled: false,
      }),

    requestGameState: (language = "en") => {
      requestCurrentGameState(language);
    },

    submitClue: (clue, clueNumber) =>
      emit("submit_clue", {
        roomCode,
        clue,
        clueNumber,
        playerId,
      }),

    revealCard: (cardId) =>
      emit("reveal_card", {
        roomCode,
        cardId,
        playerId,
      }),

    endTurn: () =>
      emit("end_turn", {
        roomCode,
        playerId,
      }),

    restartGame: (language = "en") => {
      processedCardRevealsRef.current.clear();

      emit("restart_game", {
        roomCode,
        language,
        playerId,
        timerEnabled: false,
      });
    },

    refreshRoom: () =>
      emit("refresh_room", {
        roomCode,
      }),

    kickPlayer: (kickedPlayerId) =>
      emit("kick_player", {
        roomCode,
        playerId,
        kickedPlayerId,
      }),

    resetTeams: (targetRoomCode = roomCode, targetPlayerId = playerId) => {
      socketRef.current?.emit("reset_teams", {
        roomCode: targetRoomCode,
        playerId: targetPlayerId,
      });
    },

    randomizeTeams: (targetRoomCode = roomCode, targetPlayerId = playerId) => {
      socketRef.current?.emit("randomize_teams", {
        roomCode: targetRoomCode,
        playerId: targetPlayerId,
      });
    },

    leaveRoom: (targetRoomCode = roomCode, targetPlayerId = playerId) => {
      socketRef.current?.emit("leave_game_room", {
        roomCode: targetRoomCode,
        playerId: targetPlayerId,
      });
    },

    startTimer: (timerData = {}) =>
      emit("start_timer", {
        roomCode,
        playerId,
        ...timerData,
      }),

    resetTimer: (timerData = {}) =>
      emit("reset_timer", {
        roomCode,
        playerId,
        ...timerData,
      }),

    updateTimerSettings: (settings = {}) =>
      emit("update_timer_settings", {
        roomCode,
        playerId,
        ...settings,
      }),

    timerExpired: (timerData = {}) =>
      emit("timer_expired", {
        roomCode,
        playerId,
        ...timerData,
      }),
  };

  const on = {
    cardRevealed: (fn) => {
      listenersRef.current.onCardRevealed = fn;
    },

    clueSubmitted: (fn) => {
      listenersRef.current.onClueSubmitted = fn;
    },

    gameOver: (fn) => {
      listenersRef.current.onGameOver = fn;
    },

    turnSwitched: (fn) => {
      listenersRef.current.onTurnSwitched = fn;
    },

    playerJoined: (fn) => {
      listenersRef.current.onPlayerJoined = fn;
    },

    playerLeft: (fn) => {
      listenersRef.current.onPlayerLeft = fn;
    },

    timerStarted: (fn) => {
      listenersRef.current.onTimerStarted = fn;
    },

    timerReset: (fn) => {
      listenersRef.current.onTimerReset = fn;
    },

    timerSettingsUpdated: (fn) => {
      listenersRef.current.onTimerSettingsUpdated = fn;
    },

    error: (fn) => {
      listenersRef.current.onError = fn;
    },
  };

  return {
    connected,
    game,
    players,
    actions,
    on,
  };
}
