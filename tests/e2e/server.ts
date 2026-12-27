import { startHub } from './hub.ts';

await startHub(Number(process.argv[2]));
