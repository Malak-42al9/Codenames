import {
  pgTable,
  serial,
  varchar,
  boolean,
  timestamp,
  integer,
} from 'drizzle-orm/pg-core';

export const rooms = pgTable('rooms', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 20 }).notNull().unique(),
  language: varchar('language', { length: 10 }).notNull().default('en'),
  status: varchar('status', { length: 20 }).notNull().default('waiting'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const players = pgTable('players', {
  id: serial('id').primaryKey(),
  nickname: varchar('nickname', { length: 50 }).notNull(),
  roomId: integer('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'cascade' }),
  team: varchar('team', { length: 10 }),
  role: varchar('role', { length: 20 }),
  isHost: boolean('is_host').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const games = pgTable('games', {
  id: serial('id').primaryKey(),

  roomId: integer('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'cascade' }),

  currentTurn: varchar('current_turn', { length: 10 })
    .notNull()
    .default('blue'),

  turnPhase: varchar('turn_phase', { length: 10 })
    .notNull()
    .default('clue'),

  clue: varchar('clue', { length: 100 }),
  clueNumber: integer('clue_number'),

  gameOver: boolean('game_over').default(false).notNull(),
  winnerTeam: varchar('winner_team', { length: 10 }),

  createdAt: timestamp('created_at').defaultNow().notNull(),
});


export const cards = pgTable('cards', {
  id: serial('id').primaryKey(),

  gameId: integer('game_id')
    .notNull()
    .references(() => games.id, { onDelete: 'cascade' }),

  word: varchar('word', { length: 50 }).notNull(),

  type: varchar('type', { length: 10 }).notNull(),

  revealed: boolean('revealed').default(false).notNull(),
});
