import { useState } from 'react';
import styles from './AboutScreen.module.css';
import greeting from './eddy-hi.m4a';
import { CODE_ADDRESS, CODE_QR } from './project-address.ts';
import { connectionNotice, Screen, type ScreenProps } from './Screen.tsx';

// Many phone cameras need this much light space around a code.
const QR_MARGIN = 4;
const QR_BOX = CODE_QR.size + 2 * QR_MARGIN;

/** The hidden picture. The large one has less space around it, to fill more of the display. */
function Character({ large = false }: { large?: boolean }) {
  return (
    <svg viewBox={large ? '67 -2 234 337' : '0 0 359 341'} aria-hidden="true">
      <path strokeWidth="26" d="M96 319V115a88 88 0 0 1 176 0" />
      <path strokeWidth="21" d="M83 209.5H252" />
      <path strokeWidth="24" d="M83 307H273" />
      <path
        strokeWidth="6"
        d="M125 117v-2.5a23.5 23.5 0 0 1 47 0v2.5zM195.5 117v-2.5a23.5 23.5 0 0 1 47 0v2.5z"
      />
      <path strokeWidth="9" d="M149.5 144.5h69v3.5a34.5 34.5 0 0 1-69 0z" />
      <path strokeWidth="9.5" d="M141 217L184 270.5L227 217M184 268V296" />
    </svg>
  );
}

interface Props extends ScreenProps {
  onClose: () => void;
}

/**
 * Credits, and who made this. Addresses are plain text: the kiosk has no way back from another
 * website.
 */
export function AboutScreen({ state, lastUpdate, now, onOpen, onClose }: Props) {
  const [isPictureOpen, setPictureOpen] = useState(false);
  const openPicture = () => {
    setPictureOpen(true);
    // The picture is worth showing without its sound, so a failure to play is ignored.
    new Audio(greeting).play().catch(() => {});
  };
  return (
    <Screen
      name="about"
      onOpen={onOpen}
      onClose={onClose}
      notice={connectionNotice(lastUpdate, now, state.settings)}
    >
      <div className={styles.about}>
        <h1>About Family Hub</h1>
        <section>
          <h2>Made by</h2>
          <p className={styles.main}>Nathan Anderson</p>
        </section>
        <section>
          <h2>Weather</h2>
          <p className={styles.main}>Weather data by Open-Meteo.com</p>
          <p>Numbers are rounded and conditions are grouped.</p>
          <p>Creative Commons Attribution 4.0 license</p>
          <p>creativecommons.org/licenses/by/4.0</p>
        </section>
        <section>
          <h2>Software</h2>
          <p className={styles.main}>React</p>
          <p>© Meta Platforms, Inc. and affiliates. MIT license</p>
        </section>
        <section>
          <h2>Code</h2>
          <p className={styles.main}>{CODE_ADDRESS.replace('https://', '')}</p>
          <p>GNU General Public License v3</p>
          <div className={styles.code}>
            <svg
              viewBox={`${-QR_MARGIN} ${-QR_MARGIN} ${QR_BOX} ${QR_BOX}`}
              className={styles.qr}
              role="img"
              aria-label="QR code for the address above"
            >
              <path d={CODE_QR.path} />
            </svg>
            <p>Scan to open it on a phone</p>
          </div>
        </section>
        <button
          type="button"
          className={styles.character}
          aria-label="Open the picture"
          onClick={openPicture}
        >
          <Character />
        </button>
        {isPictureOpen && (
          <button
            type="button"
            className={styles.picture}
            data-testid="picture"
            aria-label="Close the picture"
            onClick={() => setPictureOpen(false)}
          >
            <Character large />
          </button>
        )}
      </div>
    </Screen>
  );
}
