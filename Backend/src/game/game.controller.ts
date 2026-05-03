import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { GameService } from './game.service';

@Controller('game')
export class GameController {
  constructor(private readonly gameService: GameService) {}

  @Post('start/:roomCode')
  startGame(@Param('roomCode') roomCode: string) {
    return this.gameService.startGame(roomCode);
  }

  @Get(':roomCode')
  getGame(@Param('roomCode') roomCode: string) {
    return this.gameService.getGame(roomCode);
  }
  @Post(':roomCode/reveal/:cardId')
  revealCard(
    @Param('roomCode') roomCode: string,
    @Param('cardId') cardId: string,
    @Body('playerId') playerId: number,
  ) {
    return this.gameService.revealCard(
      roomCode,
      Number(cardId),
      Number(playerId),
    );
  }
}
