import dotenv from 'dotenv';

dotenv.config();

import { createServer } from './shared/http/createServer.js';
import { connectMongo } from './shared/mongo/connectMongo.js';

const port = Number(process.env.PORT ?? 4000);

await connectMongo();

const app = createServer();


app.get("/", (req, res) => {
  res.send("Server is running successfully!");
});

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Backend listening on port ${port}`);
});


