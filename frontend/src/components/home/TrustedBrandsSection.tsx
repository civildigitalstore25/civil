import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useProducts } from '../../context/ProductContext';
import { useBackendBrands } from '../../hooks/useBackendBrands';
import { categoryPath } from '../../utils/categoryPath';
import { slugify } from '../../utils/slugify';
import HomeSectionHeading from './HomeSectionHeading';

import adobeLogo from '../../assets/brands/adobe.svg';
import archicadLogo from '../../assets/brands/archicad.svg';
import autodeskLogo from '../../assets/brands/autodesk.svg';
import microsoftLogo from '../../assets/brands/microsoft.svg';
import sketchupLogo from '../../assets/brands/sketchup.svg';
import solidworksLogo from '../../assets/brands/solidworks.svg';

/** `slug` is the brand or category slug that holds the brand's products. */
const BRANDS = [
  { slug: 'autodesk', name: 'Autodesk', logo: autodeskLogo },
  { slug: 'microsoft', name: 'Microsoft', logo: microsoftLogo },
  { slug: 'adobe', name: 'Adobe', logo: adobeLogo },
  { slug: 'sketchup', name: 'SketchUp', logo: sketchupLogo },
  { slug: 'archicad', name: 'Archicad', logo: archicadLogo },
  { slug: 'solidworks', name: 'SolidWorks', logo: solidworksLogo },
];

/** Logos per half of the track, so the row still fills wide screens. */
const MIN_LOGOS_PER_HALF = 16;
const SECONDS_PER_LOGO = 3.5;

/** Moving row of brand logos above the footer; a brand shows only while the store has an active product from it. */
export const TrustedBrandsSection: React.FC = () => {
  const { products } = useProducts();
  const { allBrands } = useBackendBrands();

  const brands = useMemo(() => {
    // A renamed brand keeps its slug, so look the slug up by name.
    const slugByName = new Map(allBrands.map((brand) => [brand.name.trim().toLowerCase(), brand.slug]));
    const stocked = new Set(
      products
        .filter((product) => product.status !== 'inactive' && product.status !== 'draft')
        .flatMap((product) => [
          slugByName.get((product.brand || '').trim().toLowerCase()) || slugify(product.brand || ''),
          product.categorySlug || slugify(product.category || ''),
        ]),
    );
    return BRANDS.filter((brand) => stocked.has(brand.slug));
  }, [products, allBrands]);

  if (brands.length === 0) return null;

  // Two identical halves, so moving the track by -50% loops seamlessly.
  // Only the first run is exposed to keyboards and screen readers.
  const copies = Math.ceil(MIN_LOGOS_PER_HALF / brands.length) * 2;
  const items = Array.from({ length: copies }, (_, copy) => brands.map((brand) => ({ brand, copy }))).flat();

  return (
    <section aria-label="Trusted brands we offer" className="w-full border-t border-slate-200 bg-white py-8 sm:py-10 md:py-14">
      <div className="mx-auto w-[92%] max-w-[1320px]">
        <HomeSectionHeading title="Trusted Brands We Offer" />
      </div>
      <div
        className="new-products-ticker mt-5 overflow-hidden sm:mt-7"
        onBlur={(event) => {
          event.currentTarget.scrollLeft = 0;
        }}
      >
        <ul
          className="new-products-ticker__track"
          style={{ ['--ticker-duration' as string]: `${(items.length / 2) * SECONDS_PER_LOGO}s` }}
        >
          {items.map(({ brand, copy }) => (
            <li
              key={`${copy}-${brand.slug}`}
              aria-hidden={copy > 0 || undefined}
              className={`shrink-0 ${copy > 0 ? 'new-products-ticker__copy' : ''}`}
            >
              <Link
                to={categoryPath(brand.slug)}
                tabIndex={copy > 0 ? -1 : undefined}
                className="flex items-center gap-3 whitespace-nowrap px-5 py-3 text-lg font-bold text-[#0D1B2A] underline-offset-4 hover:underline focus-visible:underline sm:gap-4 sm:px-9 sm:text-2xl"
              >
                <img src={brand.logo} alt="" className="h-8 w-8 object-contain sm:h-11 sm:w-11" />
                {brand.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <p className="mx-auto mt-4 w-[92%] max-w-[1320px] text-xs text-slate-500">
        Brand names and logos belong to their respective owners.
      </p>
    </section>
  );
};

export default TrustedBrandsSection;
