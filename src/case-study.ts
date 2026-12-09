import '@fontsource/special-gothic-expanded-one/latin-400.css';
import '@fontsource-variable/inter';
import './styles/tokens.css';
import './styles/fonts.css';
import './styles/base.css';
import './styles/sections.css';
import './styles/deck.css';
import './styles/loader.css';
import './modules/loader';

import { initMobileMenu } from './modules/nav';
import { initDeck } from './modules/deck';
import { initAvatarFollow } from './modules/avatarFollow';

initMobileMenu();
initAvatarFollow();

const deck = document.querySelector<HTMLElement>('[data-deck]');
if (deck) initDeck(deck);
