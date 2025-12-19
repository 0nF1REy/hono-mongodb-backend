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

      const document = await FavYoutubeVideosModel.findById(id);
      if (!document) return c.json("Documento não encontrado!", 404);

      return c.json(document.toObject(), 200);
    });

    app.get("/d/:documentId", async (c) => {
      const id = c.req.param("documentId");
      if (!isValidObjectId(id)) return c.json("O ID é inválido!", 400);

      const document = await FavYoutubeVideosModel.findById(id);
      if (!document || !document.description) {
        return c.json("Documento ou descrição não encontrados!", 404);
      }

      const textToSend = String(document.description);

      return streamText(c, async (stream) => {
        stream.onAbort(() => {
          console.log("A transmissão foi abortada!");
        });

        for (const char of textToSend) {
          await stream.write(char);
          await stream.sleep(100);
        }
      });
    });

    app.patch("/:documentId", async (c) => {
      const id = c.req.param("documentId");
      if (!isValidObjectId(id)) return c.json("O ID é inválido!", 400);

      const document = await FavYoutubeVideosModel.findById(id);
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

      if (!isValidObjectId(id)) {
        return c.json(
          { error: "O ID fornecido possui um formato inválido!" },
          400
        );
      }

      try {
        const deletedDocument = await FavYoutubeVideosModel.findByIdAndDelete(
          id
        );

        if (!deletedDocument) {
          return c.json(
            { error: "Documento não encontrado para exclusão!" },
            404
          );
        }

        return c.json(
          {
            message: "Documento removido com sucesso!",
            data: deletedDocument.toObject(),
          },
          200
        );
      } catch (error) {
        console.error(`[DELETE ERROR]: ${error}`);

        return c.json(
          { error: "Erro interno ao processar a exclusão no servidor." },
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
