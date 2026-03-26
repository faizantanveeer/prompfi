import { type AppStatus } from "@/types";

type StatusBarProps = {
  hasFinalPrompt: boolean;
  hasMessages: boolean;
  status: AppStatus;
};

function getStatusCopy({
  hasFinalPrompt,
  hasMessages,
  status
}: StatusBarProps): string | null {
  if (!hasMessages && !hasFinalPrompt && status === "idle") {
    return null;
  }
  if (hasFinalPrompt || status === "done") {
    return "Ready to improve your prompt";
  }
  if (status === "streaming" || status === "finalizing") {
    return "Prompfi is thinking...";
  }
  return "Ask me anything to help improve your prompt";
}

export function StatusBar(props: StatusBarProps) {
  const copy = getStatusCopy(props);
  if (!copy) {
    return null;
  }

  return (
    <p className="animate-fade-up py-4 text-center text-[length:var(--text-sm)] text-text-tertiary transition-opacity duration-200">
      {copy}
    </p>
  );
}
