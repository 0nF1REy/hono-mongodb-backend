import { Hono } from "hono";
import { v4 as uuidv4 } from "uuid";
import { streamText } from "hono/streaming";

const videos = [];

const app = new Hono();

// Home
app.get("/", (c) => {
  return c.html("<h1>Bem-vindo ao curso intensivo de Hono</h1>");
});

// Criação
app.post("/video", async (c) => {
  try {
    const { videoName, channelName, duration } = await c.req.json();

    if (!videoName || !channelName || duration == null) {
      return c.json({ message: "Dados inválidos" }, 400);
    }

    const newVideo = {
      id: uuidv4(),
      videoName,
      channelName,
      duration,
    };

    videos.push(newVideo);
    return c.json(newVideo, 201);
  } catch {
    return c.json({ error: "Corpo JSON inválido" }, 400);
  }
});

// Ler todos (stream)
app.get("/videos", (c) => {
  return streamText(c, async (stream) => {
    for (const video of videos) {
      await stream.writeln(JSON.stringify(video));
      await stream.sleep(1000);
    }
  });
});

// Ler por ID
app.get("/video/:id", (c) => {
  const { id } = c.req.param();
  const video = videos.find((video) => video.id === id);

  if (!video) {
    return c.json({ message: "Vídeo não encontrado!" }, 404);
  }

  return c.json(video);
});

// Atualização
app.put("/video/:id", async (c) => {
  const { id } = c.req.param();
  const index = videos.findIndex((video) => video.id === id);

  if (index === -1) {
    return c.json({ message: "Vídeo não encontrado!" }, 404);
  }

  try {
    const { videoName, channelName, duration } = await c.req.json();

    videos[index] = {
      ...videos[index],
      videoName: videoName ?? videos[index].videoName,
      channelName: channelName ?? videos[index].channelName,
      duration: duration ?? videos[index].duration,
    };

    return c.json(videos[index]);
  } catch {
    return c.json({ error: "Corpo JSON inválido" }, 400);
  }
});

// Deletar por ID
app.delete("/video/:id", (c) => {
  const { id } = c.req.param();
  const index = videos.findIndex((video) => video.id === id);

  if (index === -1) {
    return c.json({ message: "Vídeo não encontrado!" }, 404);
  }

  videos.splice(index, 1);
  return c.json({ message: "Vídeo deletado!" });
});

// Deletar todos
app.delete("/videos", (c) => {
  videos.length = 0;
  return c.json({ message: "Todos os vídeos foram deletados!" });
});

// app.fire()

export default app;
