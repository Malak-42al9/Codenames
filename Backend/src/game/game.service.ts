import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { eq, desc } from 'drizzle-orm';
import { db } from '../db/db';
import { cards, games, players, rooms } from '../db/schema';

const WORDS_BY_LANGUAGE: Record<string, string[]> = {
  en: [
    'Apple',
    'Moon',
    'River',
    'Train',
    'Bottle',
    'Bridge',
    'Doctor',
    'Castle',
    'Forest',
    'Pencil',
    'Tiger',
    'Camera',
    'Rocket',
    'School',
    'Planet',
    'Pizza',
    'Ocean',
    'Laptop',
    'Garden',
    'Queen',
    'Cloud',
    'Market',
    'Phone',
    'Desert',
    'Engine',
  ],
  tr: [
    'Elma',
    'Ay',
    'Nehir',
    'Tren',
    'Şişe',
    'Köprü',
    'Doktor',
    'Kale',
    'Orman',
    'Kalem',
    'Kaplan',
    'Kamera',
    'Roket',
    'Okul',
    'Gezegen',
    'Pizza',
    'Okyanus',
    'Laptop',
    'Bahçe',
    'Kraliçe',
    'Bulut',
    'Pazar',
    'Telefon',
    'Çöl',
    'Motor',
  ],
  ar: [
    'تفاحة',
    'قمر',
    'نهر',
    'قطار',
    'زجاجة',
    'جسر',
    'طبيب',
    'قلعة',
    'غابة',
    'قلم',
    'نمر',
    'كاميرا',
    'صاروخ',
    'مدرسة',
    'كوكب',
    'بيتزا',
    'محيط',
    'حاسوب',
    'حديقة',
    'ملكة',
    'سحابة',
    'سوق',
    'هاتف',
    'صحراء',
    'محرك',
  ],
};

type GameWithCards = typeof games.$inferSelect & {
  cards: (typeof cards.$inferSelect)[];
  language: string;
  cardWordsLanguage: string;
  cardLanguage: string;
  wordsLanguage: string;
};

function normalizeLanguage(language?: string) {
  return Object.prototype.hasOwnProperty.call(WORDS_BY_LANGUAGE, language ?? '')
    ? (language as keyof typeof WORDS_BY_LANGUAGE)
    : 'en';
}

function shuffleArray<T>(array: T[]): T[] {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface RevealResult {
  game: GameWithCards;
  revealedCard: typeof cards.$inferSelect;
  /** 'correct' | 'wrong' | 'assassin' | 'neutral' */
  outcome: string;
  turnSwitched: boolean;
  gameOver: boolean;
  winnerTeam: string | null;
}

@Injectable()
export class GameService {
  async startGame(roomCode: string, language = 'en') {
    const room = await this.getRoomOrThrow(roomCode);
    const requestedLanguage = normalizeLanguage(language);
    const currentRoomLanguage = normalizeLanguage(room.language ?? 'en');

    const existingGame = await db
      .select()
      .from(games)
      .where(eq(games.roomId, room.id))
      .orderBy(desc(games.createdAt))
      .limit(1)
      .then((r) => r[0]);

    if (existingGame) {
      const existingCards = await db
        .select()
        .from(cards)
        .where(eq(cards.gameId, existingGame.id));

      const gameHasStarted =
        existingGame.gameOver ||
        Boolean(existingGame.clue) ||
        existingGame.turnPhase !== 'clue' ||
        existingCards.some((card) => card.revealed);

      // The board may be auto-created in English when players join by link.
      // Before the real game starts, the host is allowed to change the card
      // language. Recreate the untouched board and broadcast the selected language.
      if (requestedLanguage !== currentRoomLanguage && !gameHasStarted) {
        await this.deleteGamesForRoom(room.id);
        await this.updateRoomLanguage(room.id, requestedLanguage);
        return this.createNewGame(room.id, requestedLanguage);
      }

      return this.attachLanguage(existingGame, existingCards, currentRoomLanguage);
    }

    await this.updateRoomLanguage(room.id, requestedLanguage);
    return this.createNewGame(room.id, requestedLanguage);
  }

  async restartGame(roomCode: string, language = 'en') {
    const room = await this.getRoomOrThrow(roomCode);
    const nextLanguage = normalizeLanguage(language || room.language || 'en');

    await this.deleteGamesForRoom(room.id);
    await this.updateRoomLanguage(room.id, nextLanguage);

    return this.createNewGame(room.id, nextLanguage);
  }

  async getGame(roomCode: string) {
    const room = await this.getRoomOrThrow(roomCode);
    const roomLanguage = normalizeLanguage(room.language ?? 'en');

    const game = await db
      .select()
      .from(games)
      .where(eq(games.roomId, room.id))
      .orderBy(desc(games.createdAt))
      .limit(1)
      .then((r) => r[0]);

    if (!game) throw new NotFoundException('Game not found');

    const gameCards = await db
      .select()
      .from(cards)
      .where(eq(cards.gameId, game.id));

    return this.attachLanguage(game, gameCards, roomLanguage);
  }

  async submitClue(
    roomCode: string,
    playerId: number,
    clue: string,
    clueNumber: number,
  ) {
    const room = await this.getRoomOrThrow(roomCode);
    const roomLanguage = normalizeLanguage(room.language ?? 'en');

    const game = await db
      .select()
      .from(games)
      .where(eq(games.roomId, room.id))
      .orderBy(desc(games.createdAt))
      .limit(1)
      .then((r) => r[0]);

    if (!game) throw new NotFoundException('Game not found');
    if (game.gameOver) throw new BadRequestException('Game is already over');

    if (game.turnPhase !== 'clue') {
      throw new BadRequestException('Not in clue phase');
    }

    const player = await db
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1)
      .then((r) => r[0]);

    if (!player) throw new NotFoundException('Player not found');

    if (player.roomId !== room.id) {
      throw new BadRequestException('Player does not belong to this room');
    }

    if (player.role !== 'spymaster') {
      throw new BadRequestException('Only spymaster can submit clue');
    }

    if (player.team !== game.currentTurn) {
      throw new BadRequestException("Not your team's turn");
    }

    const cleanedClue = clue?.trim();

    if (!cleanedClue) {
      throw new BadRequestException('Clue cannot be empty');
    }

    if (!Number.isInteger(clueNumber) || clueNumber < 1 || clueNumber > 9) {
      throw new BadRequestException('Clue number must be between 1 and 9');
    }

    const [updated] = await db
      .update(games)
      .set({
        clue: cleanedClue,
        clueNumber,
        turnPhase: 'reveal',
      })
      .where(eq(games.id, game.id))
      .returning();

    const gameCards = await db
      .select()
      .from(cards)
      .where(eq(cards.gameId, game.id));

    return this.attachLanguage(updated, gameCards, roomLanguage);
  }

  async revealCard(
    roomCode: string,
    cardId: number,
    playerId: number,
  ): Promise<RevealResult> {
    const room = await this.getRoomOrThrow(roomCode);
    const roomLanguage = normalizeLanguage(room.language ?? 'en');

    const game = await db
      .select()
      .from(games)
      .where(eq(games.roomId, room.id))
      .orderBy(desc(games.createdAt))
      .limit(1)
      .then((r) => r[0]);

    if (!game) throw new NotFoundException('Game not found');

    if (game.gameOver) {
      throw new BadRequestException('Game is already over');
    }

    if (game.turnPhase !== 'reveal') {
      throw new BadRequestException(
        'A clue must be submitted before revealing cards',
      );
    }

    const player = await db
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1)
      .then((r) => r[0]);

    if (!player) {
      throw new NotFoundException('Player not found');
    }

    if (player.roomId !== room.id) {
      throw new BadRequestException('Player does not belong to this room');
    }

    if (player.role !== 'operative') {
      throw new BadRequestException('Only operatives can reveal cards');
    }

    if (player.team !== game.currentTurn) {
      throw new BadRequestException("Not your team's turn");
    }

    const selectedCard = await db
      .select()
      .from(cards)
      .where(eq(cards.id, cardId))
      .limit(1)
      .then((r) => r[0]);

    if (!selectedCard) {
      throw new NotFoundException('Card not found');
    }

    if (selectedCard.gameId !== game.id) {
      throw new BadRequestException('Card does not belong to this game');
    }

    if (selectedCard.revealed) {
      throw new BadRequestException('Card already revealed');
    }

    const [revealedCard] = await db
      .update(cards)
      .set({ revealed: true })
      .where(eq(cards.id, cardId))
      .returning();

    const allCards = await db
      .select()
      .from(cards)
      .where(eq(cards.gameId, game.id));

    const currentTurn = game.currentTurn as 'blue' | 'green';
    const opposingTeam = currentTurn === 'blue' ? 'green' : 'blue';

    if (revealedCard.type === 'assassin') {
      const [finalGame] = await db
        .update(games)
        .set({ gameOver: true, winnerTeam: opposingTeam, turnPhase: 'clue' })
        .where(eq(games.id, game.id))
        .returning();

      return {
        game: this.attachLanguage(finalGame, allCards, roomLanguage),
        revealedCard,
        outcome: 'assassin',
        turnSwitched: false,
        gameOver: true,
        winnerTeam: opposingTeam,
      };
    }

    const blueRemaining = allCards.filter(
      (c) => c.type === 'blue' && !c.revealed,
    ).length;
    const greenRemaining = allCards.filter(
      (c) => c.type === 'green' && !c.revealed,
    ).length;

    if (blueRemaining === 0 || greenRemaining === 0) {
      const winner = blueRemaining === 0 ? 'blue' : 'green';
      const [finalGame] = await db
        .update(games)
        .set({ gameOver: true, winnerTeam: winner, turnPhase: 'clue' })
        .where(eq(games.id, game.id))
        .returning();

      return {
        game: this.attachLanguage(finalGame, allCards, roomLanguage),
        revealedCard,
        outcome: 'correct',
        turnSwitched: false,
        gameOver: true,
        winnerTeam: winner,
      };
    }

    const isCorrectTeamCard = revealedCard.type === currentTurn;
    const isNeutral = revealedCard.type === 'neutral';

    let outcome: string;
    let newTurn = currentTurn;
    let newPhase = game.turnPhase as string;

    if (isCorrectTeamCard) {
      outcome = 'correct';
    } else if (isNeutral) {
      outcome = 'neutral';
      newTurn = opposingTeam;
      newPhase = 'clue';
    } else {
      outcome = 'wrong';
      newTurn = opposingTeam;
      newPhase = 'clue';
    }

    const turnSwitched = newTurn !== currentTurn;

    const [updatedGame] = await db
      .update(games)
      .set({
        currentTurn: newTurn,
        turnPhase: newPhase,
        ...(turnSwitched ? { clue: null, clueNumber: null } : {}),
      })
      .where(eq(games.id, game.id))
      .returning();

    const updatedCards = await db
      .select()
      .from(cards)
      .where(eq(cards.gameId, game.id));

    return {
      game: this.attachLanguage(updatedGame, updatedCards, roomLanguage),
      revealedCard,
      outcome,
      turnSwitched,
      gameOver: false,
      winnerTeam: null,
    };
  }

  async endTurn(roomCode: string) {
    const room = await this.getRoomOrThrow(roomCode);
    const roomLanguage = normalizeLanguage(room.language ?? 'en');

    const game = await db
      .select()
      .from(games)
      .where(eq(games.roomId, room.id))
      .orderBy(desc(games.createdAt))
      .limit(1)
      .then((r) => r[0]);

    if (!game) throw new NotFoundException('Game not found');
    if (game.gameOver) throw new BadRequestException('Game is already over');

    const newTurn = game.currentTurn === 'blue' ? 'green' : 'blue';

    const [updated] = await db
      .update(games)
      .set({
        currentTurn: newTurn,
        turnPhase: 'clue',
        clue: null,
        clueNumber: null,
      })
      .where(eq(games.id, game.id))
      .returning();

    const gameCards = await db
      .select()
      .from(cards)
      .where(eq(cards.gameId, game.id));

    return this.attachLanguage(updated, gameCards, roomLanguage);
  }

  private async getRoomOrThrow(roomCode: string) {
    const room = await db
      .select()
      .from(rooms)
      .where(eq(rooms.code, roomCode))
      .then((r) => r[0]);

    if (!room) throw new NotFoundException('Room not found');
    return room;
  }

  private async deleteGamesForRoom(roomId: number) {
    const existingGames = await db
      .select()
      .from(games)
      .where(eq(games.roomId, roomId));

    for (const game of existingGames) {
      await db.delete(cards).where(eq(cards.gameId, game.id));
    }

    await db.delete(games).where(eq(games.roomId, roomId));
  }

  private async updateRoomLanguage(roomId: number, language: string) {
    await db
      .update(rooms)
      .set({ language })
      .where(eq(rooms.id, roomId));
  }

  private attachLanguage(
    game: typeof games.$inferSelect,
    gameCards: (typeof cards.$inferSelect)[],
    language = 'en',
  ): GameWithCards {
    const normalizedLanguage = normalizeLanguage(language);

    return {
      ...game,
      cards: gameCards,
      language: normalizedLanguage,
      cardWordsLanguage: normalizedLanguage,
      cardLanguage: normalizedLanguage,
      wordsLanguage: normalizedLanguage,
    };
  }

  private async createNewGame(roomId: number, language = 'en') {
    const normalizedLanguage = normalizeLanguage(language);
    const startingTeam: 'blue' | 'green' =
      Math.random() < 0.5 ? 'blue' : 'green';
    const otherTeam: 'blue' | 'green' =
      startingTeam === 'blue' ? 'green' : 'blue';

    const [game] = await db
      .insert(games)
      .values({
        roomId,
        // The team with 9 cards must start the game.
        currentTurn: startingTeam,
        turnPhase: 'clue',
        gameOver: false,
      })
      .returning();

    const wordList = WORDS_BY_LANGUAGE[normalizedLanguage];
    const shuffledWords = shuffleArray(wordList);

    const cardTypes = shuffleArray([
      ...Array(9).fill(startingTeam),
      ...Array(8).fill(otherTeam),
      ...Array(7).fill('neutral'),
      'assassin',
    ]);

    const cardsToInsert = shuffledWords.map((word, index) => ({
      gameId: game.id,
      word,
      type: cardTypes[index] as string,
      revealed: false,
    }));

    const createdCards = await db
      .insert(cards)
      .values(cardsToInsert)
      .returning();

    return this.attachLanguage(game, createdCards, normalizedLanguage);
  }
}
