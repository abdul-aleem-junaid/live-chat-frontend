import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { socketManager } from '@/app/lib/socket';
import { Socket } from 'socket.io-client';

export function useSocket() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const { data: session, status } = useSession();

  useEffect(() => {
    if (status === 'authenticated' && session?.accessToken) {
      socketManager.connect()
        .then((socketInstance) => {
          setSocket(socketInstance);
          setIsConnected(true);
        })
        .catch(() => {
          setIsConnected(false);
        });
    }

    return () => {
      if (status === 'unauthenticated') {
        socketManager.disconnect();
        setSocket(null);
        setIsConnected(false);
      }
    };
  }, [session, status]);

  useEffect(() => {
    const currentSocket = socketManager.getSocket();
    if (currentSocket) {
      const handleConnect = () => setIsConnected(true);
      const handleDisconnect = () => setIsConnected(false);

      currentSocket.on('connect', handleConnect);
      currentSocket.on('disconnect', handleDisconnect);

      return () => {
        currentSocket.off('connect', handleConnect);
        currentSocket.off('disconnect', handleDisconnect);
      };
    }
  }, [socket]);

  return { socket, isConnected };
}