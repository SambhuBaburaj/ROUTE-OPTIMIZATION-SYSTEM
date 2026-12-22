export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Logistics Route Optimization System API',
    version: '1.0.0',
    description:
      'REST API for hub/route management, Dijkstra shortest-path optimization, dynamic traffic recalculation, DFS cycle detection, Top-K fastest route analytics, JWT RBAC security, and Socket.IO real-time updates.',
  },
  servers: [
    { url: '/api/v1', description: 'Versioned API' },
    { url: '/', description: 'Root spec aliases' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        security: [],
        responses: {
          '200': { description: 'Service is healthy and database is connected' },
          '503': { description: 'Service is running without active database connection' },
        },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user (assigned VIEWER role)',
        security: [],
        responses: {
          '201': { description: 'User registered' },
          '409': { description: 'Email already exists' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate and receive JWT token',
        security: [],
        responses: {
          '200': { description: 'Login successful' },
          '401': { description: 'Invalid credentials' },
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get authenticated user profile',
        responses: { '200': { description: 'Profile retrieved' } },
      },
    },
    '/hubs': {
      get: {
        tags: ['Hubs'],
        summary: 'List hubs with pagination and filters',
        responses: { '200': { description: 'Paginated hubs list' } },
      },
      post: {
        tags: ['Hubs'],
        summary: 'Create a hub (ADMIN only)',
        responses: { '201': { description: 'Hub created' } },
      },
    },
    '/routes': {
      get: {
        tags: ['Routes'],
        summary: 'List delivery routes with pagination and filters',
        responses: { '200': { description: 'Paginated routes list' } },
      },
      post: {
        tags: ['Routes'],
        summary: 'Create a delivery route (ADMIN, DISPATCHER)',
        responses: { '201': { description: 'Route created' } },
      },
    },
    '/routes/{id}/block': {
      patch: {
        tags: ['Routes'],
        summary: 'Block or unblock a route and trigger recalculation (ADMIN, DISPATCHER)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Route block status updated' } },
      },
    },
    '/optimize': {
      get: {
        tags: ['Optimization'],
        summary: 'Find shortest delivery path using Dijkstra (or K-shortest with ?k=)',
        parameters: [
          { name: 'source', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'destination', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'k', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 10 } },
          { name: 'bypassCache', in: 'query', required: false, schema: { type: 'boolean' } },
        ],
        responses: {
          '200': { description: 'Optimal route calculated' },
          '404': { description: 'No path found between hubs' },
        },
      },
    },
    '/traffic/update': {
      post: {
        tags: ['Traffic'],
        summary: 'Update traffic conditions (single or batch) and queue recalculation (ADMIN, DISPATCHER)',
        responses: {
          '202': { description: 'Traffic updated and recalculation queued' },
          '200': { description: 'No matching routes found' },
        },
      },
    },
    '/deliveries': {
      get: {
        tags: ['Deliveries'],
        summary: 'List deliveries with pagination and filters',
        responses: { '200': { description: 'Paginated deliveries list' } },
      },
      post: {
        tags: ['Deliveries'],
        summary: 'Create a delivery and auto-assign optimal route (ADMIN, DISPATCHER)',
        responses: { '201': { description: 'Delivery created' } },
      },
    },
    '/analytics/top-routes': {
      get: {
        tags: ['Analytics'],
        summary: 'Retrieve Top-K fastest active routes using a bounded Max-Heap',
        parameters: [
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 5 } },
        ],
        responses: { '200': { description: 'Top fastest routes retrieved' } },
      },
    },
    '/analytics/cycles': {
      get: {
        tags: ['Analytics'],
        summary: 'Detect circular route dependencies using iterative 3-color DFS',
        parameters: [
          { name: 'minCycleLength', in: 'query', required: false, schema: { type: 'integer', default: 2 } },
        ],
        responses: { '200': { description: 'Cycle analysis completed' } },
      },
    },
  },
} as const;
