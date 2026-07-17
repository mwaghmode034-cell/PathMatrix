import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";

export function useSocket() {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState(null);

  useEffect(() => {
    socketRef.current = io(SERVER_URL, {
      reconnectionDelay: 1000,
      reconnection: true,
      reconnectionAttempts: 10,
    });

    socketRef.current.on("connect", () => {
      setConnected(true);
    });

    socketRef.current.on("disconnect", () => {
      setConnected(false);
    });

    socketRef.current.on("route_updated", (data) => {
      setLastEvent({ type: "route_updated", data, ts: Date.now() });
    });

    socketRef.current.on("ride_result", (data) => {
      setLastEvent({ type: "ride_result", data, ts: Date.now() });
    });

    socketRef.current.on("route_reset", () => {
      setLastEvent({ type: "route_reset", data: {}, ts: Date.now() });
    });

    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  const emitRideRequest = (requestData) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit("new_ride_request", requestData);
    }
  };

  return { connected, lastEvent, emitRideRequest };
}
