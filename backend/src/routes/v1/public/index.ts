import { Router } from 'express';
import { publicServicesRouter } from './services.routes';
import { publicEnquiriesRouter } from './enquiries.routes';
import { publicWebsiteRouter } from './website.routes';
import { publicPanjangamRouter } from './panjangam.routes';

const publicRouter = Router();

publicRouter.use('/services', publicServicesRouter);
publicRouter.use('/enquiries', publicEnquiriesRouter);
publicRouter.use('/website-content', publicWebsiteRouter);
publicRouter.use('/panjangam', publicPanjangamRouter);

export { publicRouter };
