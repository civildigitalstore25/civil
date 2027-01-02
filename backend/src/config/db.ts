import { config } from './index.js';
import { connect, ensureTables } from '../db/odm.js';
import { seedSuperAdmin } from '../seed.js';
import { Banner } from '../models/Banner.js';
import { BannerProducts } from '../models/BannerProducts.js';
import { BlogAutoSettings } from '../models/BlogAutoSettings.js';
import { BlogCategory } from '../models/BlogCategory.js';
import { BlogKeyword } from '../models/BlogKeyword.js';
import { BlogPost } from '../models/BlogPost.js';
import { Brand } from '../models/Brand.js';
import { Cart } from '../models/Cart.js';
import { CommunityPopup } from '../models/CommunityPopup.js';
import { CommunityPopupCount } from '../models/CommunityPopupCount.js';
import { ContentTranslation } from '../models/ContentTranslation.js';
import { Coupon } from '../models/Coupon.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Referral } from '../models/Referral.js';
import { Review } from '../models/Review.js';
import { ReviewRequestSettings } from '../models/ReviewRequestSettings.js';
import { SalesOfferSettings } from '../models/SalesOfferSettings.js';
import { Subscriber } from '../models/Subscriber.js';
import { User } from '../models/User.js';
import { ViewCount } from '../models/ViewCount.js';

declare global {
  // eslint-disable-next-line no-var
  var __civilDbReady: Promise<void> | undefined;
}

export const ALL_MODELS = [User, Product, Order, Review, Cart, Coupon, Brand, Banner, BannerProducts, BlogPost, BlogCategory, BlogKeyword, BlogAutoSettings, CommunityPopup, CommunityPopupCount, ContentTranslation, ReviewRequestSettings, Subscriber, ViewCount, Referral, SalesOfferSettings];

export const connectDB = async (): Promise<void> => {
  try {
    await connect(config.databaseUrl);
    await ensureTables(ALL_MODELS);
    console.log('MySQL connected');
  } catch (error) {
    console.error(`MySQL Connection Error: ${(error as Error).message}`);
    throw error;
  }
};

/** Connect DB, create missing tables, and seed the superadmin once. */
export const ensureDbReady = async (): Promise<void> => {
  if (!globalThis.__civilDbReady) {
    globalThis.__civilDbReady = (async () => {
      await connectDB();
      await seedSuperAdmin();
    })().catch((error) => {
      // Allow the next request to retry after a transient failure.
      globalThis.__civilDbReady = undefined;
      throw error;
    });
  }

  await globalThis.__civilDbReady;
};
