import React from 'react';
import { Helmet } from 'react-helmet-async';
import type { Product } from '../../types/product';
import { buildProductSeo } from '../../utils/productSeo';

/** Per-product title / description / OG tags for share previews. */
export const ProductSeoHelmet: React.FC<{ product: Product }> = ({ product }) => {
  const pageUrl = typeof window !== 'undefined' ? window.location.href.split('?')[0] : '';
  const seo = buildProductSeo(product, pageUrl);

  return (
    <Helmet>
      <title>{seo.title}</title>
      <meta name="description" content={seo.description} />
      <meta name="keywords" content={seo.keywords} />
      <link rel="canonical" href={seo.url} />
      <meta property="og:type" content="product" />
      <meta property="og:site_name" content="Civil DigitalStore" />
      <meta property="og:title" content={seo.title} />
      <meta property="og:description" content={seo.description} />
      <meta property="og:url" content={seo.url} />
      {seo.image ? <meta property="og:image" content={seo.image} /> : null}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={seo.title} />
      <meta name="twitter:description" content={seo.description} />
      {seo.image ? <meta name="twitter:image" content={seo.image} /> : null}
    </Helmet>
  );
};

export default ProductSeoHelmet;
