import { MessageCircle } from "lucide-react";

export function EmptyState() {
  return (
    <div className="flex-1 flex items-center justify-center bg-slate-900/30">
      <div className="text-center">
        <div className="w-16 h-16 bg-linear-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center mx-auto mb-4">
          <MessageCircle className="w-8 h-8 text-white" />
        </div>
        <h3 className="text-xl font-semibold text-white mb-2">
          Welcome to Live Chat
        </h3>
        <p className="text-slate-400">Select a chat to start messaging</p>
      </div>
    </div>
  );
}
