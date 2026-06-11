import 'dotenv/config';
import { createApp } from './app.js';
import { createMailer } from './lib/mailer.js';

const app = createApp({ sendMail: createMailer() });
const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`Adis Sefer Webseite läuft auf http://localhost:${port}`);
});
