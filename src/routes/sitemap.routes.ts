import { Router } from 'express';
import { sitemapController } from '../controllers/sitemap.controller';

const router = Router();

router.get('/sitemap.xml', sitemapController.generateSitemap);
router.get('/rss', sitemapController.generateRSS);
router.get('/json', sitemapController.generateJSON);
router.get('/txt', sitemapController.generateTXT);

export default router;
