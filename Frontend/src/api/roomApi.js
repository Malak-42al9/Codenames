const API_URL = "http://localhost:3000/rooms";

export async function createRoom() {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error("Failed to create room");
  }

  return response.json();
}

export async function getRoomByCode(code) {
  const response = await fetch(`${API_URL}/${code}`);

  if (!response.ok) {
    throw new Error("Failed to get room");
  }

  return response.json();
}

export async function joinRoom(code, nickname) {
  const response = await fetch(`${API_URL}/${code}/join`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ nickname }),
  });

  if (!response.ok) {
    throw new Error("Failed to join room");
  }

  return response.json();
}

export async function updatePlayerRole(playerId, team, role) {
  const response = await fetch(`${API_URL}/players/${playerId}/role`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ team, role }),
  });

  if (!response.ok) {
    throw new Error("Failed to update player role");
  }

  return response.json();
}
export async function startGame(roomCode) {
  const response = await fetch(`http://localhost:3000/game/start/${roomCode}`, {
    method: "POST",
  });

  if (!response.ok) {
    throw new Error("Failed to start game");
  }

  return response.json();
}

export async function getGame(roomCode) {
  const response = await fetch(`http://localhost:3000/game/${roomCode}`);

  if (!response.ok) {
    throw new Error("Failed to get game");
  }

  return response.json();
}

export async function revealCard(roomCode, cardId) {
  const response = await fetch(
    `http://localhost:3000/game/${roomCode}/reveal/${cardId}`,
    {
      method: "POST",
    },
  );

  if (!response.ok) {
    throw new Error("Failed to reveal card");
  }

  return response.json();
}
