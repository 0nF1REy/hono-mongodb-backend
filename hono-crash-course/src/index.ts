import { Hono } from "hono";
import { poweredBy } from "hono/powered-by";
import { logger } from "hono/logger";
import dbConnect from "./db/connect";
import FavYoutubeVideosModel from "./db/fav-youtube-model";
import { isValidObjectId } from "mongoose";
import { streamText } from "hono/streaming";

const app = new Hono();

// Middlewares
app.use(poweredBy());
app.use(logger());

dbConnect()
  .then(() => {
    // GET – Obter lista
    app.get("/", async (c) => {
      const documents = await FavYoutubeVideosModel.find();
      return c.json(
        documents.map((d) => d.toObject()),
        200
      );
    });

    // Criação do documento
    app.post("/", async (c) => {
      const formData = await c.req.json();
      if (!formData.thumbnailUrl) delete formData.thumbnailUrl;

      const favYoutubeVideosObj = new FavYoutubeVideosModel(formData);
      try {
        const document = await favYoutubeVideosObj.save();
        return c.json(document.toObject(), 201);
      } catch (error) {
        return c.json(
          (error as any)?.message || "Erro interno do servidor",
          500
        );
      }
    });

    // Buscar documento pelo ID
    app.get("/:documentId", async (c) => {
      const id = c.req.param("documentId");
      if (!isValidObjectId(id)) return c.json("O ID é inválido!", 400);

      const document = FavYoutubeVideosModel.findById(id);
      if (!document) return c.json("Documento não encontrado!", 404);

      return c.json(document, 200);
    });

    app.get("/d/:documentId", async (c) => {
      const id = c.req.param("documentId");
      if (!isValidObjectId(id)) return c.json("O ID é inválido!", 400);

      const document = await FavYoutubeVideosModel.findById(id);
      if (!document) return c.json("Documento não encontrado!", 404);

      return streamText(c, async (stream) => {
        stream.onAbort(() => {
          console.log("A transmissão foi abortada!");
        });
        for (let i = 0; i < document.description.length; i++) {
          await stream.write(document.description[i]);
          await stream.sleep(1000);
        }
      });
    });

    app.patch("/:documentId", async (c) => {
      const id = c.req.param("documentId");
      if (!isValidObjectId(id)) return c.json("O ID é inválido!", 400);

      const document = FavYoutubeVideosModel.findById(id);
      if (!document) return c.json("Documento não encontrado!", 404);

      const formData = await c.req.json();

      if (!formData.thumbnailUrl) delete formData.thumbnailUrl;

      try {
        const updatedDocument = await FavYoutubeVideosModel.findByIdAndUpdate(
          id,
          formData,
          {
            new: true,
          }
        );
        return c.json(updatedDocument?.toObject(), 200);
      } catch (error) {
        return c.json(
          (error as any)?.message || "Erro interno do servidor",
          500
        );
      }
    });

    app.delete("/:documentId", async (c) => {
      const id = c.req.param("documentId");
      if (!isValidObjectId(id)) return c.json("O ID é inválido!", 400);

      try {
        const deletedDocument = await FavYoutubeVideosModel.findByIdAndDelete(
          id
        );
        return c.json(deletedDocument?.toObject(), 200);
      } catch (error) {
        return c.json(
          (error as any)?.message || "Erro interno do servidor",
          500
        );
      }
    });
  })
  .catch((err) => {
    app.get("/*", (c) => {
      return c.text(
        `Houve uma falha para se conectar com o MongoDB: ${err.message}`
      );
    });
  });

app.onError((err, c) => {
  return c.text(`Erro do app: ${err.message}`);
});

export default app;
