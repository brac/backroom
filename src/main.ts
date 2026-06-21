import { bootstrap } from './app/bootstrap';
import { DEFAULT_SEED } from './data/run';

bootstrap(DEFAULT_SEED).catch((err: unknown) => {
  console.error('[backroom] failed to start', err);
});
