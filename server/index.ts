import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 4000);
const { app } = createApp();

app.listen(PORT, '127.0.0.1', () => {
  console.log(`DEVELOP WITH AMAN Business OS API listening on http://127.0.0.1:${PORT}`);
});
