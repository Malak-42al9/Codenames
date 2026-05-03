import { useEffect, useRef, useState, useMemo } from "react";
import { useLocation, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Howl } from "howler";
import GamePageHeader from "../GamePageHeader/GamePageHeader";
import Homepage from "../Homepage/Homepage";
import styles from "./GamePage.module.css";
import Card from "../Card/card";
import blueImg from "../../assets/blue-card-character.png";
import greenImg from "../../assets/green-card-character.png";
import TeamCard from "../TeamCard/TeamCard";
import timerEndSound from "../../assets/sounds/timer-sound.mp3";
import { updatePlayerRole, joinRoom, getRoomByCode } from "../../api/roomApi";
import { useSocket } from "../../hooks/useSocket";
import assassinRevealSound from "../../assets/sounds/assassin-reveal.mp3";
import neutralRevealSound from "../../assets/sounds/neutral-reveal.mp3";
import wrongTeamRevealSound from "../../assets/sounds/wrong-team-reveal.mp3";

export default function GamePage({ roomId, nickname }) {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const params = useParams();

  const roomCode = roomId || params.roomId || "";
  const nicknameFromState = location.state?.nickname;
  const nicknameFromStorage =
    sessionStorage.getItem("codenames_nickname") || "";
  const resolvedNickname = (
    nickname ||
    nicknameFromState ||
    nicknameFromStorage ||
    ""
  ).trim();

  const [cardWordsLanguage, setCardWordsLanguage] = useState("en");
  const [clueText, setClueText] = useState("");
  const [sentClue, setSentClue] = useState("");
  const [sentClueNumber, setSentClueNumber] = useState(1);
  const [clueDisplayMode, setClueDisplayMode] = useState("hidden");
  const [clueNumber, setClueNumber] = useState(1);
  const [revealedCardsThisTurn, setRevealedCardsThisTurn] = useState(0);

  const [timerEnabled, setTimerEnabled] = useState(false);
  const [timerValue, setTimerValue] = useState(60);
  const [timeLeft, setTimeLeft] = useState(60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const timerValueRef = useRef(60);
  const timerEnabledRef = useRef(false);
  const timerExpiredRef = useRef(false);
  const isTimerRunningRef = useRef(false);

  const [loadingRoom, setLoadingRoom] = useState(true);
  const [joinError, setJoinError] = useState("");
  const [invalidRoom, setInvalidRoom] = useState(false);
  const [gameNotification, setGameNotification] = useState(null);
  const [showGameOverModal, setShowGameOverModal] = useState(false);

  const [showNicknamePrompt, setShowNicknamePrompt] = useState(false);
  const [promptNickname, setPromptNickname] = useState("");

  const clueTimerRef = useRef(null);
  const notificationTimerRef = useRef(null);
  const gameOverDelayTimerRef = useRef(null);
  const warningAudioRef = useRef(null);
  const joinAttemptedRef = useRef(false);
  const connectionSeenRef = useRef(false);
  const connectionStableAtRef = useRef(0);
  const connectionLostTimerRef = useRef(null);
  const pageOpenedAtRef = useRef(Date.now());
  const recentNotificationsRef = useRef(new Map());
  const recentJoinedPlayersRef = useRef(new Map());
  const recentLeftPlayersRef = useRef(new Map());
  const autoEndTurnRef = useRef(false);
  const gameSyncRequestedRef = useRef(false);
  const gameSyncRetryTimerRef = useRef(null);

  const getPlayerNameFromPayload = (payload) =>
    payload?.nickname ||
    payload?.player?.nickname ||
    payload?.name ||
    t("player");

  const getPlayerNotificationKey = (payload) => {
    const playerId = payload?.playerId ?? payload?.player?.id;
    const playerName = getPlayerNameFromPayload(payload);

    return playerId
      ? `id:${playerId}`
      : `name:${playerName.toLowerCase().trim()}`;
  };

  const getGlobalNotificationStore = () => {
    if (typeof window === "undefined") return null;

    window.__codenamesNotificationStore ??= {
      recent: new Map(),
      joined: new Map(),
      left: new Map(),
    };

    return window.__codenamesNotificationStore;
  };

  const shouldShowPlayerNotification = (type, payload) => {
    const playerId = payload?.playerId ?? payload?.player?.id;
    const key = getPlayerNotificationKey(payload);
    const now = Date.now();
    const currentPlayerId = sessionStorage.getItem("playerId");

    if (playerId && String(playerId) === String(currentPlayerId)) {
      return false;
    }

    const globalStore = getGlobalNotificationStore();
    const recentMap = globalStore?.recent ?? recentNotificationsRef.current;
    const joinedMap = globalStore?.joined ?? recentJoinedPlayersRef.current;
    const leftMap = globalStore?.left ?? recentLeftPlayersRef.current;

    const sameKey = `${type}:${key}`;
    const lastSameNotificationAt = recentMap.get(sameKey) ?? 0;

    if (now - lastSameNotificationAt < 15000) {
      return false;
    }

    if (type === "leave") {
      const lastJoinAt = joinedMap.get(key) ?? 0;
      if (now - lastJoinAt < 12000) {
        recentMap.set(sameKey, now);
        return false;
      }

      leftMap.set(key, now);
    }

    if (type === "join") {
      const lastLeaveAt = leftMap.get(key) ?? 0;
      if (now - lastLeaveAt < 12000) {
        joinedMap.set(key, now);
        recentMap.set(sameKey, now);
        return false;
      }

      joinedMap.set(key, now);
    }

    recentMap.set(sameKey, now);
    return true;
  };

  const showGameNotification = ({ type, title, message, toastId }) => {
    const globalStore = getGlobalNotificationStore();
    const recentMap = globalStore?.recent ?? recentNotificationsRef.current;
    const now = Date.now();
    const notificationKey = `toast:${toastId || type}:${title}:${message || ""}`;
    const lastToastAt = recentMap.get(notificationKey) ?? 0;

    if (now - lastToastAt < 8000) return;

    recentMap.set(notificationKey, now);

    const id = toastId || `${type}-${title}-${now}`;

    setGameNotification({ id, type, title, message });

    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
    }

    notificationTimerRef.current = setTimeout(() => {
      setGameNotification((current) => (current?.id === id ? null : current));
    }, 3200);
  };

  const showCluePopupThenBottom = (clue, num) => {
    setSentClue(clue);
    setSentClueNumber(num);
    setClueDisplayMode("center");

    if (clueTimerRef.current) clearTimeout(clueTimerRef.current);
    clueTimerRef.current = setTimeout(() => {
      setClueDisplayMode("top");
    }, 2200);
  };

  const wrongSoundRef = useRef(null);
  const neutralSoundRef = useRef(null);
  const assassinSoundRef = useRef(null);
  const pendingGameOverModalRef = useRef(false);
  const assassinSoundPlayingRef = useRef(false);
  const recentRevealSoundsRef = useRef(new Map());

  const getGlobalRevealSoundStore = () => {
    if (typeof window === "undefined") return null;

    window.__codenamesRevealSoundStore ??= new Map();
    return window.__codenamesRevealSoundStore;
  };

  const clearRevealSoundStoreForRoom = () => {
    const globalStore = getGlobalRevealSoundStore();
    const roomPrefix = `${roomCode}:`;

    recentRevealSoundsRef.current.clear();

    if (!globalStore) return;

    for (const key of globalStore.keys()) {
      if (key.startsWith(roomPrefix)) {
        globalStore.delete(key);
      }
    }
  };

  useEffect(() => {
    wrongSoundRef.current = new Howl({
      src: [wrongTeamRevealSound],
      volume: 0.75,
      html5: true,
    });

    neutralSoundRef.current = new Howl({
      src: [neutralRevealSound],
      volume: 0.75,
      html5: true,
    });

    assassinSoundRef.current = new Howl({
      src: [assassinRevealSound],
      volume: 0.9,
      html5: true,
      onplay: () => {
        assassinSoundPlayingRef.current = true;
      },
      onend: () => {
        assassinSoundPlayingRef.current = false;

        if (pendingGameOverModalRef.current) {
          pendingGameOverModalRef.current = false;
          setShowGameOverModal(true);
        }
      },
      onloaderror: () => {
        assassinSoundPlayingRef.current = false;
      },
      onplayerror: () => {
        assassinSoundPlayingRef.current = false;
      },
    });

    return () => {
      wrongSoundRef.current?.unload();
      neutralSoundRef.current?.unload();
      assassinSoundRef.current?.unload();
    };
  }, []);

  const [currentPlayerId, setCurrentPlayerId] = useState(() => {
    return Number(sessionStorage.getItem("playerId")) || null;
  });

  const canConnect = Boolean(roomCode && resolvedNickname && currentPlayerId);

  const { connected, game, players, actions, on } = useSocket(
    canConnect ? roomCode : null,
    canConnect ? currentPlayerId : null,
    canConnect ? resolvedNickname : null,
  );

  useEffect(() => {
    if (!canConnect) return;

    if (connected) {
      connectionSeenRef.current = true;
      connectionStableAtRef.current = Date.now();

      if (connectionLostTimerRef.current) {
        clearTimeout(connectionLostTimerRef.current);
        connectionLostTimerRef.current = null;
      }

      return;
    }

    if (!connectionSeenRef.current) return;

    const now = Date.now();
    const pageJustOpened = now - pageOpenedAtRef.current < 5000;
    const connectionWasTooRecent = now - connectionStableAtRef.current < 3000;

    if (pageJustOpened || connectionWasTooRecent) return;

    if (connectionLostTimerRef.current) return;

    connectionLostTimerRef.current = setTimeout(() => {
      connectionLostTimerRef.current = null;

      if (!connectionSeenRef.current) return;

      showGameNotification({
        type: "lost",
        title: t("connectionLost"),
        message: t("tryingToReconnect"),
      });
    }, 1200);
  }, [connected, canConnect]);

  const cards = useMemo(
    () => [...(game?.cards ?? [])].sort((a, b) => a.id - b.id),
    [game?.cards],
  );
  const currentTurn = game?.currentTurn ?? "blue";
  const turnPhase = game?.turnPhase ?? "clue";
  const gameOver = game?.gameOver ?? false;
  const winnerTeam = game?.winnerTeam ?? "";
  const isArabic = i18n.language?.startsWith("ar");

  const getSyncedCardLanguage = (sourceGame) => {
    return (
      sourceGame?.cardWordsLanguage ||
      sourceGame?.cardLanguage ||
      sourceGame?.wordsLanguage ||
      sourceGame?.language ||
      sourceGame?.settings?.cardWordsLanguage ||
      sourceGame?.settings?.cardLanguage ||
      sourceGame?.settings?.language ||
      null
    );
  };

  useEffect(() => {
    if (typeof game?.timerEnabled === "boolean") {
      setTimerEnabled(game.timerEnabled);
      timerEnabledRef.current = game.timerEnabled;
    }

    if (Number(game?.timerValue)) {
      setTimerValue(Number(game.timerValue));
      timerValueRef.current = Number(game.timerValue);
      setTimeLeft(Number(game.timerValue));
    }
  }, [game?.timerEnabled, game?.timerValue]);

  useEffect(() => {
    const syncedLanguage = getSyncedCardLanguage(game);

    if (!["en", "ar", "tr"].includes(syncedLanguage)) return;
    if (syncedLanguage === cardWordsLanguage) return;

    setCardWordsLanguage(syncedLanguage);
  }, [
    game?.cardWordsLanguage,
    game?.cardLanguage,
    game?.wordsLanguage,
    game?.language,
    game?.settings?.cardWordsLanguage,
    game?.settings?.cardLanguage,
    game?.settings?.language,
    cardWordsLanguage,
  ]);
  useEffect(() => {
    timerValueRef.current = timerValue;
  }, [timerValue]);

  useEffect(() => {
    timerEnabledRef.current = timerEnabled;
  }, [timerEnabled]);

  useEffect(() => {
    isTimerRunningRef.current = isTimerRunning;
  }, [isTimerRunning]);

  const currentTurnRef = useRef(currentTurn);

  useEffect(() => {
    currentTurnRef.current = currentTurn;
  }, [currentTurn]);

  useEffect(() => {
    if (
      Array.isArray(game?.cards) &&
      game.cards.length > 0 &&
      game.cards.every((card) => !card.revealed)
    ) {
      clearRevealSoundStoreForRoom();
    }
  }, [game?.cards]);

  useEffect(() => {
    if (gameOver && winnerTeam) {
      setShowGameOverModal(false);

      if (gameOverDelayTimerRef.current) {
        clearTimeout(gameOverDelayTimerRef.current);
        gameOverDelayTimerRef.current = null;
      }

      pendingGameOverModalRef.current = true;

      const assassinSound = assassinSoundRef.current;

      if (assassinSoundPlayingRef.current || assassinSound?.playing()) {
        return;
      }

      gameOverDelayTimerRef.current = setTimeout(() => {
        if (
          pendingGameOverModalRef.current &&
          !assassinSoundPlayingRef.current &&
          !assassinSound?.playing()
        ) {
          pendingGameOverModalRef.current = false;
          setShowGameOverModal(true);
        }
      }, 1800);

      return;
    }

    pendingGameOverModalRef.current = false;
    assassinSoundPlayingRef.current = false;
    setShowGameOverModal(false);

    if (gameOverDelayTimerRef.current) {
      clearTimeout(gameOverDelayTimerRef.current);
      gameOverDelayTimerRef.current = null;
    }
  }, [gameOver, winnerTeam]);

  const scores = {
    blue: cards.filter((c) => c.type === "blue" && !c.revealed).length,
    green: cards.filter((c) => c.type === "green" && !c.revealed).length,
  };

  useEffect(() => {
    warningAudioRef.current = new Audio(timerEndSound);
    return () => {
      warningAudioRef.current?.pause();
      warningAudioRef.current = null;
    };
  }, []);

  const stopWarningAudio = () => {
    if (warningAudioRef.current) {
      warningAudioRef.current.pause();
      warningAudioRef.current.currentTime = 0;
    }
  };

  useEffect(() => {
    if (!roomCode || joinAttemptedRef.current) return;

    if (roomCode.length !== 6) {
      setInvalidRoom(true);
      setLoadingRoom(false);
      return;
    }

    if (!resolvedNickname) {
      setShowNicknamePrompt(true);
      setLoadingRoom(false);
      return;
    }

    joinAttemptedRef.current = true;

    const joinAndLoad = async () => {
      try {
        setLoadingRoom(true);
        let room = await getRoomByCode(roomCode);
        const currentStoredId = sessionStorage.getItem("playerId");

        const alreadyInRoom = room.players?.some(
          (p) => String(p.id) === currentStoredId,
        );

        if (alreadyInRoom && currentStoredId) {
          setCurrentPlayerId(Number(currentStoredId));
        } else {
          const newPlayer = await joinRoom(roomCode, resolvedNickname);

          sessionStorage.setItem("playerId", String(newPlayer.id));
          sessionStorage.setItem("roomCode", roomCode);

          setCurrentPlayerId(Number(newPlayer.id));
        }
      } catch (err) {
        console.error("Failed to join room:", err);
        setJoinError(t("failedToLoadRoomCheckCode"));
      } finally {
        setLoadingRoom(false);
      }
    };

    joinAndLoad();
  }, [roomCode, resolvedNickname]);

  const playRevealSound = (soundRef, soundKey) => {
    const sound = soundRef.current;
    if (!sound) return false;

    const now = Date.now();

    if (soundKey) {
      const lastPlayedAt = recentRevealSoundsRef.current.get(soundKey) ?? 0;

      if (now - lastPlayedAt < 10000) {
        return false;
      }

      recentRevealSoundsRef.current.set(soundKey, now);
    }

    if (sound.playing()) {
      return false;
    }

    sound.play();
    return true;
  };
  useEffect(() => {
    on.clueSubmitted(({ clue, clueNumber: num }) => {
      setRevealedCardsThisTurn(0);
      showCluePopupThenBottom(clue, num);
    });

    on.turnSwitched(() => {
      autoEndTurnRef.current = false;
      timerExpiredRef.current = false;
      setSentClue("");
      setSentClueNumber(1);
      setClueDisplayMode("hidden");
      setClueNumber(1);
      setRevealedCardsThisTurn(0);

      stopWarningAudio();

      setIsTimerRunning(false);
      setTimeLeft(timerValueRef.current);
    });

    on.cardRevealed(({ cardId, cardType, type, outcome }) => {
      const revealedType = cardType || type;
      const activeTurn = currentTurnRef.current;
      const normalizedCardId = cardId ?? "unknown";
      const soundKey = `${roomCode}:${cardId}:${outcome || revealedType || "reveal"}`;

      if (
        outcome === "assassin" ||
        revealedType === "assassin" ||
        revealedType === "black"
      ) {
        pendingGameOverModalRef.current = true;
        assassinSoundPlayingRef.current = true;
        setShowGameOverModal(false);

        if (gameOverDelayTimerRef.current) {
          clearTimeout(gameOverDelayTimerRef.current);
          gameOverDelayTimerRef.current = null;
        }

        const started = playRevealSound(assassinSoundRef, soundKey);

        if (!started) {
          assassinSoundPlayingRef.current = Boolean(
            assassinSoundRef.current?.playing(),
          );
        }

        gameOverDelayTimerRef.current = setTimeout(() => {
          if (
            pendingGameOverModalRef.current &&
            !assassinSoundRef.current?.playing()
          ) {
            assassinSoundPlayingRef.current = false;
            pendingGameOverModalRef.current = false;
            setShowGameOverModal(true);
          }
        }, 3200);

        return;
      }

      if (
        outcome === "neutral" ||
        revealedType === "neutral" ||
        revealedType === "white"
      ) {
        playRevealSound(neutralSoundRef, soundKey);
        return;
      }

      if (
        outcome === "correct" ||
        ((revealedType === "blue" || revealedType === "green") &&
          revealedType === activeTurn)
      ) {
        return;
      }

      if (
        outcome === "wrong" ||
        ((revealedType === "blue" || revealedType === "green") &&
          revealedType !== activeTurn)
      ) {
        playRevealSound(wrongSoundRef, soundKey);
      }
    });

    on.gameOver(() => {
    });

    on.playerJoined((payload) => {
      if (!shouldShowPlayerNotification("join", payload)) return;

      const playerName = getPlayerNameFromPayload(payload);

      showGameNotification({
        type: "join",
        title: t("playerJoined", { name: playerName }),
        message: t("newPlayerEnteredRoom"),
        toastId: `player-join-${getPlayerNotificationKey(payload)}`,
      });
    });

    on.playerLeft((payload) => {
      if (!shouldShowPlayerNotification("leave", payload)) return;

      const playerName = getPlayerNameFromPayload(payload);

      showGameNotification({
        type: "leave",
        title: t("playerLeft", { name: playerName }),
        message: t("playerLeftRoom"),
        toastId: `player-leave-${getPlayerNotificationKey(payload)}`,
      });
    });
    on.timerStarted?.(
      ({ timeLeft: serverTimeLeft, timerValue: serverTimerValue }) => {
        const nextValue = Number(
          serverTimerValue || serverTimeLeft || timerValueRef.current,
        );

        timerExpiredRef.current = false;
        timerValueRef.current = nextValue;

        stopWarningAudio();
        setTimerValue(nextValue);
        setTimeLeft(Number(serverTimeLeft || nextValue));
        setIsTimerRunning(true);
      },
    );

    on.timerReset?.(
      ({ timeLeft: serverTimeLeft, timerValue: serverTimerValue }) => {
        const nextValue = Number(
          serverTimerValue || serverTimeLeft || timerValueRef.current,
        );

        timerExpiredRef.current = false;
        timerValueRef.current = nextValue;

        stopWarningAudio();
        setTimerValue(nextValue);
        setTimeLeft(Number(serverTimeLeft || nextValue));
        setIsTimerRunning(false);
      },
    );

    on.timerSettingsUpdated?.(
      ({ timerEnabled: nextEnabled, timerValue: nextValue }) => {
        if (typeof nextEnabled === "boolean") {
          setTimerEnabled(nextEnabled);
          timerEnabledRef.current = nextEnabled;

          if (!nextEnabled) {
            stopWarningAudio();
            setIsTimerRunning(false);
          }
        }

        if (Number(nextValue)) {
          const cleanValue = Number(nextValue);
          setTimerValue(cleanValue);
          timerValueRef.current = cleanValue;

          if (!isTimerRunningRef.current) {
            setTimeLeft(cleanValue);
          }
        }
      },
    );
    on.error((msg) => {
      console.warn("Socket error:", msg);
    });
  }, []);

  useEffect(() => {
    if (!connected) return;

    const hasCards = Array.isArray(game?.cards) && game.cards.length === 25;

    if (hasCards) {
      gameSyncRequestedRef.current = false;

      if (gameSyncRetryTimerRef.current) {
        clearTimeout(gameSyncRetryTimerRef.current);
        gameSyncRetryTimerRef.current = null;
      }

      return;
    }

    if (gameSyncRequestedRef.current) return;

    const currentPlayer = players.find(
      (player) => String(player.id) === String(currentPlayerId),
    );
    const currentPlayerIsHost = currentPlayer?.isHost === true;

    gameSyncRequestedRef.current = true;

    actions.requestGameState?.();

    if (currentPlayerIsHost) {
      actions.startGame(cardWordsLanguage || "en", {
        timerEnabled: false,
        timerValue: timerValueRef.current,
        cardWordsLanguage: cardWordsLanguage || "en",
        cardLanguage: cardWordsLanguage || "en",
        wordsLanguage: cardWordsLanguage || "en",
      });
    }

    gameSyncRetryTimerRef.current = window.setTimeout(() => {
      actions.requestGameState?.();

      if (currentPlayerIsHost) {
        actions.startGame(cardWordsLanguage || "en", {
          timerEnabled: false,
          timerValue: timerValueRef.current,
        });
      }

      gameSyncRequestedRef.current = false;
    }, 1200);

    return () => {
      if (gameSyncRetryTimerRef.current) {
        clearTimeout(gameSyncRetryTimerRef.current);
        gameSyncRetryTimerRef.current = null;
      }
    };
  }, [connected, game?.cards, cardWordsLanguage, players, currentPlayerId]);

  useEffect(() => {
    const hasActiveClue = Boolean(game?.clue) && game?.turnPhase === "reveal";

    if (hasActiveClue) {
      setSentClue(game.clue);
      setSentClueNumber(game.clueNumber ?? 1);

      setClueDisplayMode((currentMode) =>
        currentMode === "center" ? "center" : "top",
      );

      return;
    }

    setSentClue("");
    setSentClueNumber(1);
    setClueDisplayMode("hidden");

    if (clueTimerRef.current) {
      clearTimeout(clueTimerRef.current);
      clueTimerRef.current = null;
    }
  }, [game?.clue, game?.clueNumber, game?.turnPhase, game?.gameOver]);

  useEffect(() => {
    autoEndTurnRef.current = false;
    setRevealedCardsThisTurn(0);
  }, [currentTurn, game?.clue, game?.clueNumber, turnPhase]);

  useEffect(() => {
    setTimeLeft(timerValue);
  }, [timerValue]);

  useEffect(() => {
    if (!timerEnabled) {
      stopWarningAudio();
      setIsTimerRunning(false);
    }
  }, [timerEnabled]);

  useEffect(() => {
    if (!timerEnabled || !isTimerRunning) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timerEnabled, isTimerRunning]);

  useEffect(() => {
    return () => {
      if (clueTimerRef.current) clearTimeout(clueTimerRef.current);
      if (notificationTimerRef.current)
        clearTimeout(notificationTimerRef.current);
      if (connectionLostTimerRef.current)
        clearTimeout(connectionLostTimerRef.current);
      if (gameOverDelayTimerRef.current)
        clearTimeout(gameOverDelayTimerRef.current);
      if (gameSyncRetryTimerRef.current)
        clearTimeout(gameSyncRetryTimerRef.current);
    };
  }, []);

  const myPlayerId = currentPlayerId;

  const me = useMemo(
    () => players.find((p) => String(p.id) === String(myPlayerId)) || null,
    [players, myPlayerId],
  );

  const isRoleTaken = (team, role) =>
    players.some((p) => p.team === team && p.role === role);

  const bluePlayers = players.filter((p) => p.team === "blue");
  const greenPlayers = players.filter((p) => p.team === "green");

  const blueHasSpymaster = bluePlayers.some((p) => p.role === "spymaster");
  const greenHasSpymaster = greenPlayers.some((p) => p.role === "spymaster");

  const operativeSlotsPerTeam = Math.max(
    1,
    Math.ceil(Math.max(players.length, 4) / 2) - 1,
  );

  const blueOperativeCount = bluePlayers.filter(
    (p) => p.role === "operative",
  ).length;
  const greenOperativeCount = greenPlayers.filter(
    (p) => p.role === "operative",
  ).length;

  const blueReady = blueHasSpymaster && blueOperativeCount >= 1;
  const greenReady = greenHasSpymaster && greenOperativeCount >= 1;

  const roomReady = blueReady && greenReady;
  const playerReady = Boolean(me?.team && me?.role);
  const gameStarted = roomReady;
  const canEditCardLanguage = me?.isHost === true && !gameStarted;

  const canGiveClue =
    roomReady &&
    playerReady &&
    me?.team === currentTurn &&
    me?.role === "spymaster" &&
    turnPhase === "clue" &&
    !gameOver;

  const maxRevealsThisTurn =
    Math.max(1, Number(game?.clueNumber ?? sentClueNumber ?? clueNumber) || 1) +
    1;

  const hasRevealChanceLeft = revealedCardsThisTurn < maxRevealsThisTurn;

  const canEndTurn =
    roomReady &&
    playerReady &&
    me?.team === currentTurn &&
    me?.role === "operative" &&
    turnPhase === "reveal" &&
    !gameOver &&
    clueDisplayMode !== "center" &&
    hasRevealChanceLeft &&
    !autoEndTurnRef.current;

  const canRevealCards =
    roomReady &&
    playerReady &&
    me?.team === currentTurn &&
    me?.role === "operative" &&
    turnPhase === "reveal" &&
    !gameOver &&
    clueDisplayMode !== "center" &&
    hasRevealChanceLeft;

  const isCurrentActivePlayer =
    roomReady &&
    playerReady &&
    me?.team === currentTurn &&
    !gameOver &&
    ((turnPhase === "clue" && me?.role === "spymaster") ||
      (turnPhase === "reveal" && me?.role === "operative"));

  const canStartTimer =
    timerEnabled && isCurrentActivePlayer && !isTimerRunning;

  const canResetTimer =
    roomReady &&
    !gameOver &&
    (isTimerRunning || timeLeft !== timerValue) &&
    (me?.isHost === true || isCurrentActivePlayer);

  const canEditTimerSettings = me?.isHost === true && !isTimerRunning;

  const blueSelectedRole = me?.team === "blue" ? me.role : null;
  const greenSelectedRole = me?.team === "green" ? me.role : null;

  useEffect(() => {
    if (timeLeft === 0) {
      setIsTimerRunning(false);
      stopWarningAudio();

      if (timerEnabled && roomReady && !gameOver && !timerExpiredRef.current) {
        timerExpiredRef.current = true;
        autoEndTurnRef.current = true;

        actions.timerExpired?.({
          timerValue: timerValueRef.current,
        });
      }

      return;
    }

    if (!timerEnabled || !isTimerRunning) return;

    if (timeLeft === 8 && warningAudioRef.current) {
      warningAudioRef.current.pause();
      warningAudioRef.current.currentTime = 0;
      warningAudioRef.current.play().catch(() => {});
    }
  }, [timeLeft, timerEnabled, isTimerRunning, roomReady, gameOver]);

  const assignCurrentPlayerRole = async (team, role) => {
    if (!me) return;
    if (me.team === team && me.role === role) return;

    try {
      await updatePlayerRole(me.id, team, role);
      actions.refreshRoom();
    } catch (err) {
      console.error("Failed to update role:", err);
    }
  };

  const handleCardClick = (clickedId) => {
    if (!canRevealCards || autoEndTurnRef.current) return;

    const card = cards.find((c) => c.id === clickedId);
    if (!card || card.revealed) return;

    const nextRevealCount = revealedCardsThisTurn + 1;
    const reachedRevealLimit = nextRevealCount >= maxRevealsThisTurn;
    const isAssassin = card.type === "assassin" || card.type === "black";
    const isCurrentTeamCard = card.type === currentTurn;

    setRevealedCardsThisTurn(Math.min(nextRevealCount, maxRevealsThisTurn));

    actions.revealCard(clickedId);

    if (reachedRevealLimit && isCurrentTeamCard && !isAssassin) {
      autoEndTurnRef.current = true;
      stopWarningAudio();
      setIsTimerRunning(false);

      window.setTimeout(() => {
        actions.endTurn();
      }, 350);
    }
  };

  const showClueMessage = () => {
    if (!canGiveClue) return;
    const trimmedClue = clueText.trim();
    if (!trimmedClue) return;

    showCluePopupThenBottom(trimmedClue, clueNumber);

    setClueText("");

    actions.submitClue(trimmedClue, clueNumber);
  };

  const handleEndTurn = () => {
    if (!canEndTurn) return;
    actions.endTurn();
  };

  const handleRestartGame = () => {
    pendingGameOverModalRef.current = false;
    assassinSoundPlayingRef.current = false;
    clearRevealSoundStoreForRoom();

    if (clueTimerRef.current) {
      clearTimeout(clueTimerRef.current);
      clueTimerRef.current = null;
    }

    if (gameOverDelayTimerRef.current) {
      clearTimeout(gameOverDelayTimerRef.current);
      gameOverDelayTimerRef.current = null;
    }

    setShowGameOverModal(false);

    stopWarningAudio();
    setIsTimerRunning(false);
    setTimeLeft(timerValue);
    setClueNumber(1);
    setClueText("");
    setSentClue("");
    setSentClueNumber(1);
    setClueDisplayMode("hidden");
    setRevealedCardsThisTurn(0);

    wrongSoundRef.current?.stop();
    neutralSoundRef.current?.stop();
    assassinSoundRef.current?.stop();

    actions.restartGame(cardWordsLanguage, {
      timerEnabled,
      timerValue: timerValueRef.current,
      cardWordsLanguage,
      cardLanguage: cardWordsLanguage,
      wordsLanguage: cardWordsLanguage,
    });
  };

  const handleResetTimer = () => {
    if (!canResetTimer) return;

    actions.resetTimer?.({
      timeLeft: timerValueRef.current,
      timerValue: timerValueRef.current,
    });
  };

  const handleRandomizeTeams = async () => {
    const shuffled = [...players].sort(() => Math.random() - 0.5);

    const assignments = shuffled.map((player, i) => {
      if (i === 0) return { ...player, team: "blue", role: "spymaster" };
      if (i === 1) return { ...player, team: "green", role: "spymaster" };
      return {
        ...player,
        team: i % 2 === 0 ? "blue" : "green",
        role: "operative",
      };
    });

    for (const p of assignments) {
      try {
        await updatePlayerRole(p.id, p.team, p.role);
        actions.refreshRoom();
      } catch {}
    }

    stopWarningAudio();
    setIsTimerRunning(false);
    setTimeLeft(timerValue);
  };

  const handleCardWordsLanguageChange = (nextLanguage) => {
    if (!canEditCardLanguage) return;

    setCardWordsLanguage(nextLanguage);

    actions.startGame?.(nextLanguage, {
      timerEnabled,
      timerValue: timerValueRef.current,
      cardWordsLanguage: nextLanguage,
      cardLanguage: nextLanguage,
      wordsLanguage: nextLanguage,
    });
  };

  const handleTimerEnabledChange = (nextEnabled) => {
    if (!canEditTimerSettings) return;

    setTimerEnabled(nextEnabled);
    timerEnabledRef.current = nextEnabled;

    actions.updateTimerSettings?.({
      timerEnabled: nextEnabled,
      timerValue: timerValueRef.current,
    });
  };

  const handleTimerValueChange = (nextValue) => {
    if (!canEditTimerSettings) return;

    const cleanValue = Number(nextValue) || 60;

    setTimerValue(cleanValue);
    timerValueRef.current = cleanValue;

    if (!isTimerRunningRef.current) {
      setTimeLeft(cleanValue);
    }

    actions.updateTimerSettings?.({
      timerEnabled: timerEnabledRef.current,
      timerValue: cleanValue,
    });
  };

  const handleStartTimer = () => {
    if (!canStartTimer) return;

    actions.startTimer?.({
      timeLeft: timerValueRef.current,
      timerValue: timerValueRef.current,
      turnPhase,
      currentTurn,
    });
  };

  const handleNicknameSubmit = async () => {
    const cleaned = promptNickname.trim();
    if (cleaned.length < 2) return;

    try {
      const newPlayer = await joinRoom(roomCode, cleaned);
      sessionStorage.setItem("playerId", String(newPlayer.id));
      sessionStorage.setItem("codenames_nickname", cleaned);
      sessionStorage.setItem("roomCode", roomCode);
      setCurrentPlayerId(Number(newPlayer.id));
      setShowNicknamePrompt(false);
      joinAttemptedRef.current = false;
      window.location.reload();
    } catch (err) {
      console.error("Failed to join:", err);
    }
  };

  const timerClass =
    currentTurn === "blue"
      ? `${styles.teamTimer} ${styles.blueTeamTimer}`
      : `${styles.teamTimer} ${styles.greenTeamTimer}`;

  const renderTeamTimer = (team) => {
    if (!timerEnabled || currentTurn !== team) return null;
    return (
      <div className={timerClass}>
        <div className={styles.teamTimerTop}>
          <span className={styles.teamTimerValue}>{timeLeft}s</span>
        </div>
        <div className={styles.teamTimerBar}>
          <div
            className={styles.teamTimerFill}
            style={{
              width: `${timerValue > 0 ? (timeLeft / timerValue) * 100 : 0}%`,
            }}
          />
        </div>
      </div>
    );
  };

  if (showNicknamePrompt) {
    return (
      <Homepage
        joinLinkMode
        onJoinByLink={async (cleanedNickname) => {
          try {
            const newPlayer = await joinRoom(roomCode, cleanedNickname);

            sessionStorage.setItem("playerId", String(newPlayer.id));
            sessionStorage.setItem("codenames_nickname", cleanedNickname);
            sessionStorage.setItem("roomCode", roomCode);
            setCurrentPlayerId(Number(newPlayer.id));

            setShowNicknamePrompt(false);
            joinAttemptedRef.current = false;

            window.location.reload();
          } catch (err) {
            console.error("Failed to join:", err);
          }
        }}
      />
    );
  }

  if (loadingRoom) {
    return (
      <div className={styles.statusPage}>
        <div className={`${styles.statusCard} ${styles.loadingStatusCard}`}>
          <div className={styles.statusGlow} />
          <div className={styles.statusSpinner} />
          <p className={styles.statusEyebrow}>{t("loadingRoomEyebrow")}</p>
          <h2 className={styles.statusTitle}>{t("loadingRoom")}</h2>
          <p className={styles.statusDescription}>{t("preparingGameBoard")}</p>
        </div>
      </div>
    );
  }

  if (invalidRoom || joinError) {
    const failedTitle = invalidRoom
      ? t("invalidRoom") || "Invalid room code"
      : t("failedToLoadRoom");

    const failedMessage = invalidRoom
      ? t("roomCodeInvalidMessage")
      : joinError || t("checkRoomCodeTryAgain");

    return (
      <div className={styles.statusPage}>
        <div className={`${styles.statusCard} ${styles.failedStatusCard}`}>
          <div className={styles.statusGlow} />
          <div className={styles.failedStatusIcon}>!</div>
          <p className={styles.statusEyebrow}>{t("roomError")}</p>
          <h2 className={styles.statusTitle}>{failedTitle}</h2>
          <p className={styles.statusDescription}>{failedMessage}</p>

          {roomCode && (
            <div className={styles.failedRoomCodeBox}>
              <span className={styles.failedRoomCodeLabel}>
                {t("roomCode")}
              </span>
              <span className={styles.failedRoomCodeValue}>{roomCode}</span>
            </div>
          )}

          <div className={styles.failedStatusActions}>
            <button
              type="button"
              className={styles.failedPrimaryBtn}
              onClick={() => window.location.reload()}
            >
              {t("tryAgain")}
            </button>
            <button
              type="button"
              className={styles.failedSecondaryBtn}
              onClick={() => window.history.back()}
            >
              {t("goBack")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {gameNotification && (
        <div className={styles.gameToastHost}>
          <div
            className={`${styles.gameToast} ${
              gameNotification.type === "join"
                ? styles.gameToastJoin
                : gameNotification.type === "leave"
                  ? styles.gameToastLeave
                  : styles.gameToastLost
            } ${styles.gameToastEnter}`}
          >
            <span className={styles.gameToastIcon}>
              {gameNotification.type === "join"
                ? "👋"
                : gameNotification.type === "leave"
                  ? "🚪"
                  : "⚠️"}
            </span>
            <div className={styles.gameToastText}>
              <p className={styles.gameToastTitle}>{gameNotification.title}</p>
              {gameNotification.message && (
                <p className={styles.gameToastMessage}>
                  {gameNotification.message}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <GamePageHeader
        rolesChosen={roomReady}
        onRestartGame={handleRestartGame}
        players={players}
        language={cardWordsLanguage}
        onLanguageChange={handleCardWordsLanguageChange}
        canEditCardLanguage={canEditCardLanguage}
        timerEnabled={timerEnabled}
        timerValue={timerValue}
        onTimerEnabledChange={handleTimerEnabledChange}
        onTimerValueChange={handleTimerValueChange}
        onStartTimer={handleStartTimer}
        onResetTimer={handleResetTimer}
        isTimerRunning={isTimerRunning}
        canStartTimer={canStartTimer}
        canResetTimer={canResetTimer}
        canEditTimerSettings={canEditTimerSettings}
        onResetTeams={() => actions.resetTeams(roomCode, currentPlayerId)}
        onRandomizeTeams={() =>
          actions.randomizeTeams(roomCode, currentPlayerId)
        }
        onKickPlayer={(kickedPlayerId) => actions.kickPlayer(kickedPlayerId)}
        isHost={me?.isHost === true}
        myPlayerId={me?.id}
        onLeaveRoom={() => actions.leaveRoom(roomCode, currentPlayerId)}
      />

      <div className={styles.gameShell}>

        <aside className={`${styles.sidePanel} ${styles.leftPanel}`}>
          <div className={styles.teamPanelStack}>
            {renderTeamTimer("blue")}
            <TeamCard
              team="blue"
              title="blueTeam"
              score={scores.blue}
              image={blueImg}
              selectedRole={blueSelectedRole}
              hasSpymaster={blueHasSpymaster}
              teamMembers={bluePlayers}
              teamReady={blueReady}
              operativeSlots={operativeSlotsPerTeam}
              operativeCount={blueOperativeCount}
              onRoleSelect={(role) => assignCurrentPlayerRole("blue", role)}
              isSpymasterTaken={isRoleTaken("blue", "spymaster")}
              canChooseRole={!playerReady}
              myPlayerId={me?.id}
            />
          </div>
        </aside>

        <main className={styles.centerStage}>
          <div className={styles.boardSection}>
            <div className={styles.boardWrapper}>
              <div className={styles.woodBoard}>
                <div className={styles.boardInner}>
                  <div className={styles.gameCardContainer}>
                    {cards.map((card) => (
                      <Card
                        key={card.id}
                        card={card}
                        onClick={handleCardClick}
                        gameOver={gameOver}
                        rolesChosen={playerReady}
                        canReveal={canRevealCards}
                        isSpymaster={me?.role === "spymaster"}
                        language={cardWordsLanguage}
                      />
                    ))}
                  </div>
                </div>

                <div className={styles.clueInputContainer}>
                  <div className={styles.clueCounter}>
                    <button
                      className={styles.minusBtn}
                      onClick={() =>
                        setClueNumber((prev) => (prev > 1 ? prev - 1 : 1))
                      }
                      disabled={!canGiveClue}
                    >
                      -
                    </button>

                    <button
                      className={styles.plusBtn}
                      onClick={() => setClueNumber((prev) => prev + 1)}
                      disabled={!canGiveClue}
                    >
                      +
                    </button>
                  </div>

                  <input
                    type="text"
                    className={styles.clueInput}
                    placeholder={t("yourClue")}
                    value={clueText}
                    onChange={(e) => setClueText(e.target.value)}
                    disabled={!canGiveClue}
                  />

                  <div className={styles.clueNumber}>{clueNumber}</div>

                  <button
                    className={styles.sendBtn}
                    onClick={showClueMessage}
                    disabled={!canGiveClue || !clueText.trim()}
                  >
                    {t("send")}
                  </button>

                  {turnPhase === "reveal" && canEndTurn && (
                    <button
                      className={`${styles.sendBtn} ${styles.endTurnBtn}`}
                      onClick={handleEndTurn}
                    >
                      {t("endTurn")}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className={styles.bottomHud}>
              <div
                dir={isArabic ? "rtl" : "ltr"}
                className={`${styles.turnBanner} ${
                  isArabic ? styles.rtlTurnBanner : ""
                } ${
                  currentTurn === "blue"
                    ? styles.blueTurnBanner
                    : styles.greenTurnBanner
                } ${!sentClue ? styles.compactTurnBanner : ""}`}
              >
                <div className={styles.turnBadge}>
                  {currentTurn === "blue" ? t("blueTeam") : t("greenTeam")}
                </div>

                <div className={styles.turnTextBox}>
                  <p className={styles.turnTitle}>
                    {!roomReady
                      ? t("waitingForPlayers")
                      : turnPhase === "clue"
                        ? t("spymasterTurn")
                        : t("operativeTurn")}
                  </p>
                  <p className={styles.turnSubtitle}>
                    {!roomReady
                      ? t("waitingForTeamAndRole")
                      : turnPhase === "clue"
                        ? `${currentTurn === "blue" ? t("blue") : t("green")} ${t("spymasterShouldGiveClue")}`
                        : `${currentTurn === "blue" ? t("blue") : t("green")} ${t("operativeShouldRevealCards")}`}
                  </p>
                </div>
              </div>

              {sentClue && clueDisplayMode === "top" && (
                <div
                  className={`${styles.clueDisplay} ${styles.clueDisplayTop}`}
                >
                  <div className={styles.clueGlow}></div>
                  <p className={styles.clueLabel}>{t("currentClue")}</p>
                  <div className={styles.clueContent}>
                    <span className={styles.clueWord}>{sentClue}</span>
                    <span className={styles.clueDivider}></span>
                    <span className={styles.clueCount}>{sentClueNumber}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>

        <aside className={`${styles.sidePanel} ${styles.rightPanel}`}>
          <div className={styles.teamPanelStack}>
            {renderTeamTimer("green")}
            <TeamCard
              team="green"
              title="greenTeam"
              score={scores.green}
              image={greenImg}
              selectedRole={greenSelectedRole}
              hasSpymaster={greenHasSpymaster}
              teamMembers={greenPlayers}
              teamReady={greenReady}
              operativeSlots={operativeSlotsPerTeam}
              operativeCount={greenOperativeCount}
              onRoleSelect={(role) => assignCurrentPlayerRole("green", role)}
              isSpymasterTaken={isRoleTaken("green", "spymaster")}
              canChooseRole={!playerReady}
              myPlayerId={me?.id}
            />
          </div>
        </aside>
      </div>

      {sentClue && clueDisplayMode === "center" && (
        <div className={styles.clueOverlay}>
          <div className={`${styles.clueDisplay} ${styles.clueDisplayCenter}`}>
            <div className={styles.clueGlow}></div>
            <p className={styles.clueLabel}>{t("currentClue")}</p>
            <div className={styles.clueContent}>
              <span className={styles.clueWord}>{sentClue}</span>
              <span className={styles.clueDivider}></span>
              <span className={styles.clueCount}>{sentClueNumber}</span>
            </div>
          </div>
        </div>
      )}

      {gameOver && winnerTeam && showGameOverModal && (
        <div className={styles.gameOverOverlay}>
          <div
            className={`${styles.gameOverModal} ${
              winnerTeam === "blue" ? styles.blueWinModal : styles.greenWinModal
            }`}
          >
            <p className={styles.gameOverLabel}>{t("gameOver")}</p>
            <h2 className={styles.gameOverTitle}>
              {winnerTeam === "blue" ? t("blueTeam") : t("greenTeam")}{" "}
              {t("wins")}
            </h2>
            <p className={styles.gameOverSubtitle}>
              {t("assassinCardRevealed")}
            </p>
            <button
              className={styles.gameOverButton}
              onClick={handleRestartGame}
            >
              {t("restart")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
