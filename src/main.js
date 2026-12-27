import { store } from './state/store.js';
import { UIController } from './ui/uiController.js';
import { initAutoUpdater } from './updater.js';

new UIController(store);
initAutoUpdater(store);
