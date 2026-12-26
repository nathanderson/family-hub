import { join } from 'node:path';
import { DEV_PORT } from '../shared/dev-port.ts';
import { buildApp } from './app.ts';
import { ConfigError, loadConfig, type Config } from './config.ts';
import { fetchWeather } from './open-meteo.ts';
import { WeatherCache } from './weather-cache.ts';
import { readWebBuild } from './web-build.ts';

const root = join(import.meta.dirname, '../..');
const dev = process.argv.includes('--dev');

function readConfig(): Config {
  try {
    const path = process.env.HUB_CONFIG ?? join(root, 'config.json');
    return loadConfig(path, join(root, 'config.example.json'));
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    console.error(error.message);
    process.exit(1);
  }
}

const config = readConfig();
const weather = new WeatherCache(
  () => fetchWeather(config),
  (error) => app.log.warn(`Weather could not be retrieved: ${error}`),
);
const app = buildApp({
  settings: config,
  weather,
  ...(dev ? {} : { web: readWebBuild(join(root, 'dist')) }),
  logger: true,
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    weather.stop();
    void app.close().then(() => process.exit(0));
  });
}

await app.listen(dev ? { port: DEV_PORT, host: '127.0.0.1' } : { port: config.port, host: '0.0.0.0' });
void weather.start();
