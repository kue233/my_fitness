const { gql } = require('graphql-tag');

const typeDefs = gql`
  type User {
    id: ID!
    name: String!
    email: String!
    orders: [Order!]
  }

  type Product {
    id: ID!
    name: String!
    description: String
    price: Float!
    inventory: Inventory!
  }

  type Inventory {
    productId: ID!
    quantity: Int!
    status: String!
  }

  type Order {
    id: ID!
    user: User!
    items: [OrderItem!]!
    totalAmount: Float!
    status: String!
    createdAt: String!
  }

  type OrderItem {
    product: Product!
    quantity: Int!
    priceAtTime: Float!
  }

  type Query {
    hello: String!
    users: [User!]!
    user(id: ID!): User
    products: [Product!]!
    product(id: ID!): Product
    orders(userId: ID!): [Order!]!
    checkInventory(productId: ID!): Inventory!
  }

  type Mutation {
    # 智能库存同步：当用户下单时，自动通过 GraphQL 更新数据库
    createOrder(userId: ID!, items: [OrderItemInput!]!): Order!
    updateInventory(productId: ID!, quantityChange: Int!): Inventory!
  }

  input OrderItemInput {
    productId: ID!
    quantity: Int!
  }
`;

module.exports = typeDefs;
