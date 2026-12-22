import { Router } from 'express';
import { healthRouter } from './health.routes';
import { adminRouter } from './admin';
import { publicRouter } from './public';

const v1Router = Router();

v1Router.use('/health', healthRouter);
v1Router.use('/public', publicRouter);
v1Router.use('/admin', adminRouter);

export { v1Router };
