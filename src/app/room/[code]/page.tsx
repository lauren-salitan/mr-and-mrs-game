import Room from "./Room";
import { normalizeRoomCode } from "@/lib/roomCode";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <Room code={normalizeRoomCode(code)} />;
}
