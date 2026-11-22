'use client';

import { useOrganiceStore } from '@/lib/store';
import { getConnection } from '@/lib/relationships';

export function ConnectionButton({ targetUserId }: { targetUserId: string }) {
  const { activePersona, connections, connectUser, disconnectUser, respondConnection } = useOrganiceStore();
  if (targetUserId === activePersona.id) return null;

  const connection = getConnection(connections, activePersona.id, targetUserId);
  const incoming = connection?.status === 'PENDING' && connection.targetUserId === activePersona.id;
  const pending = connection?.status === 'PENDING';
  const connected = connection?.status === 'CONNECTED';
  const buttonClass = 'min-h-11 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 transition-colors';

  if (incoming) {
    return (
      <span className="flex flex-wrap gap-2">
        <button className={buttonClass} onClick={() => respondConnection(connection.id, 'CONNECTED')}>
          Accept request
        </button>
        <button className={buttonClass} onClick={() => respondConnection(connection.id, 'REJECTED')}>
          Decline
        </button>
      </span>
    );
  }

  return (
    <button
      className={buttonClass}
      onClick={() => connected || pending ? disconnectUser(targetUserId) : connectUser(targetUserId)}
    >
      {connected ? 'Remove connection' : pending ? 'Cancel request' : 'Connect'}
    </button>
  );
}
