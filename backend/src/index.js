const config = require('./config');

const express = require('express');
const { ApolloServer } = require('@apollo/server');
const { expressMiddleware } = require('@apollo/server/express4');
const cors = require('cors');
const typeDefs = require('./schema');
const resolvers = require('./resolvers');

async function startServer() {
  const app = express();

  // Stateless middleware: 为 Cloud Load Balancing 做好准备
  // 解析 token 并提取用户信息，但不依赖于本地 session/状态
  const authMiddleware = (req, res, next) => {
    const token = req.headers.authorization || '';
    // 假设通过 JWT 解码获取 userId，这里仅作演示
    if (token) {
      req.user = { id: 'decoded-user-id', roles: ['user'] };
    } else {
      req.user = null;
    }
    next();
  };

  app.use(cors());
  app.use(express.json());
  app.use(authMiddleware);

  // 健康检查接口，Load Balancer 需要
  app.get('/health', (req, res) => res.status(200).send('OK'));

  const server = new ApolloServer({
    typeDefs,
    resolvers,
  });

  await server.start();

  app.use('/graphql', expressMiddleware(server, {
    context: async ({ req }) => ({ user: req.user }),
  }));

  const PORT = config.port;
  app.listen(PORT, () => {
    console.log(`🚀 Server ready at http://localhost:${PORT}/graphql`);
  });
}

startServer().catch(err => {
  console.error(err);
});
