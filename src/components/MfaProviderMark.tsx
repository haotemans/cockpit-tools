import { Bot, Github, Gitlab, MessageCircle, MousePointer2, ShieldCheck, Sparkles } from 'lucide-react';
import type { MfaProvider } from '../utils/mfaAccounts';

export function MfaProviderMark({ provider, title, small = false }: {
  provider?: MfaProvider;
  title: string;
  small?: boolean;
}) {
  const size = small ? 16 : 24;
  const icon = () => {
    switch (provider) {
      case 'OpenAI': return <Bot size={size} />;
      case 'GitHub': return <Github size={size} />;
      case 'GitLab': return <Gitlab size={size} />;
      case 'Discord': return <MessageCircle size={size} />;
      case 'Claude': return <Sparkles size={size} />;
      case 'Cursor': return <MousePointer2 size={size} />;
      case 'Google': return <span className="mfa-google-g">G</span>;
      case 'Microsoft': return <span className="mfa-ms-grid" />;
      default: return title ? Array.from(title)[0]?.toUpperCase() : <ShieldCheck size={size} />;
    }
  };
  return <span className="mfa-provider-mark" data-provider={provider} data-small={small} aria-hidden="true">{icon()}</span>;
}
