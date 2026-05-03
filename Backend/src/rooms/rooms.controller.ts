import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { RoomsService } from './rooms.service';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  @Post()
  createRoom() {
    return this.roomsService.createRoom();
  }

  @Get(':code')
  getRoom(@Param('code') code: string) {
    return this.roomsService.getRoomByCode(code);
  }

  @Post(':code/join')
  joinRoom(@Param('code') code: string, @Body('nickname') nickname: string) {
    return this.roomsService.joinRoom(code, nickname);
  }

  @Patch('players/:id/role')
  updatePlayerRole(
    @Param('id') id: string,
    @Body('team') team: string,
    @Body('role') role: string,
  ) {
    return this.roomsService.updatePlayerRole(+id, team, role);
  }

  @Post(':code/reset-teams')
  resetTeams(@Param('code') code: string) {
    return this.roomsService.resetTeams(code);
  }

  @Post(':code/randomize-teams')
  randomizeTeams(@Param('code') code: string) {
    return this.roomsService.randomizeTeams(code);
  }
  @Post('players/:id/leave')
  leaveRoom(@Param('id') id: string) {
    return this.roomsService.leaveRoom(+id);
  }
}
