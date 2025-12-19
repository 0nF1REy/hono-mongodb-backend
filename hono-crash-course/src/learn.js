import { Hono } from "hono";
import { v4 as uuidv4 } from "uuid";
import { streamText } from "hono/streaming";

const videos = [];

const app = new Hono();

app.get("/", (c) => {
  return c.html("<h1>Bem-vindo ao curso intensivo de Hono</h1>");
});

app.post("/video", async (c) => {
  try {
    const { videoName, channelName, duration } = await c.req.json();

    const newVideo = {
      id: uuidv4(),
      videoName,
      channelName,
      duration,
    };

    videos.push(newVideo);
    return c.json(newVideo);
  } catch {
    return c.json({ error: "Corpo JSON inválido" }, 400);
  }
});

// Ler tudo (usando stream)
app.get("/videos", (c) => {
  return streamText(c, async (stream) => {
    for (const video of videos) {
      await stream.writeln(JSON.stringify(video) + "\n");
    }
  });
});

export default app;
