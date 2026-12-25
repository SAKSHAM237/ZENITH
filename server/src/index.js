import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import cors from 'cors';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { config } from './config/env.js';
import { resolvers } from './graphql/resolvers.js';
import { typeDefs } from './graphql/typeDefs.js';
import { ensureIssTimeSeriesCollection } from './models/IssPosition.js';
import { startSchedulers } from './services/ingestion/scheduler.js';

export async function createServer() {
  await mongoose.connect(config.mongoUri);
  const tsInfo = await ensureIssTimeSeriesCollection(config.issTtlSeconds);
  let mongoHost = 'MongoDB';
  try {
    mongoHost = new URL(config.mongoUri).host || 'MongoDB';
  } catch {
    mongoHost = 'MongoDB';
  }
  console.log(
    `[MongoDB] Connected (${mongoHost}); iss_positions=${tsInfo.type}, TTL=${tsInfo.expireAfterSeconds}s`
  );

  const app = express();
  const httpServer = http.createServer(app);

  const apolloServer = new ApolloServer({
    typeDefs,
    resolvers,
    plugins: [ApolloServerPluginDrainHttpServer({ httpServer })],
  });

  await apolloServer.start();

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => {
    res.json({
      ok: mongoose.connection.readyState === 1,
      service: 'zenith-server',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/graphql', expressMiddleware(apolloServer));

  const stopSchedulers = startSchedulers();

  await new Promise((resolve) => httpServer.listen({ port: config.port }, resolve));
  console.log(`[Zenith Server] GraphQL ready at http://localhost:${config.port}/graphql`);

  const shutdown = async () => {
    stopSchedulers();
    await apolloServer.stop();
    await mongoose.disconnect();
    httpServer.close();
  };

  return { app, httpServer, apolloServer, shutdown };
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  import.meta.url.toLowerCase() === pathToFileURL(path.resolve(process.argv[1])).href.toLowerCase();

if (isEntrypoint) {
  createServer().catch((err) => {
    console.error('[Zenith Server] Fatal startup error:', err);
    process.exit(1);
  });
}
