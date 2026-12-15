export function roomFloor(room: string, storedFloor?: number) {
  const number = room.trim();
  return /^\d{3}$/.test(number) ? Number(number[0]) : storedFloor;
}
