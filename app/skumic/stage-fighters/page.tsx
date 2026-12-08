import type { Metadata } from 'next';
import SkumicGamePage from '../../../components/skumic/game-page';

export const metadata: Metadata = {
  title: 'Stage Fighters | Skumic Arcade',
  description: 'Vecht met Matar en Gauthier tegen de computer met touchbediening of toetsenbord, of speel met twee op één toetsenbord.',
  alternates: { canonical: '/skumic/stage-fighters/' },
  icons: { icon: '/skumic/assets/logo.webp' },
};

export default function StageFightersPage() {
  return <SkumicGamePage title="Stage Fighters" src="https://codeflow-studios-production.up.railway.app/skumic-ranked/stage-fighters/?v=fighter-joystick-1" />;
}
