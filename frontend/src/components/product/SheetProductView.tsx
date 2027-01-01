import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import type { Product } from '../../types/product';
import { useQuickBuy } from '../../hooks/useQuickBuy';
import { buildAccessPlans, filledFaqs, hasLiveWindow, plainText, reviewStats } from '../../utils/productDisplay';
import { rupees } from '../home/homeKit';
import ProductGallery from './ProductGallery';
import ProductShareButtons from './ProductShareButtons';
import { SHEET_CONTENT, type SheetSample } from './sheetContent';

const WIDTH = 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8';
const HEADING = 'font-display! text-[2.1rem] font-extrabold leading-none text-[#0D1B2A] sm:text-[2.75rem]';
const FOCUS = 'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]';
const PRIMARY = `flex h-12 cursor-pointer items-center justify-center rounded-lg bg-[#0D1B2A] text-base font-bold text-white transition-colors hover:bg-[#1B2D50] sm:h-14 ${FOCUS}`;
const SECONDARY = `flex h-12 cursor-pointer items-center justify-center gap-1.5 rounded-lg border-2 border-[#0D1B2A] bg-white text-base font-bold text-[#0D1B2A] transition-colors hover:bg-[#EDF1F7] sm:h-14 ${FOCUS}`;

/** Outlines of the box in the store's own cover pictures, so the box sits on yellow without its white square. */
const BOX_OUTLINES: Record<string, string> = {
  'RCC-Rate-Analysis-Qty_inuvul': '20.1% 11%, 26.2% 7.4%, 80% 12.1%, 80.1% 90.2%, 26.5% 93.5%, 20.1% 91%',
  'Steel-Quantity-Calculation-For-One-Way-Slab_yjnzqk': '19.9% 11.6%, 25.7% 8.1%, 80.2% 12.4%, 80.2% 89.7%, 25.7% 92%, 19.9% 89.9%',
  'Steel-Quantity-Calculation-For-Two-Way-Slab_eppzyr': '20.3% 11.1%, 26.2% 7.4%, 80.5% 12.6%, 80.5% 88.8%, 26.2% 91.7%, 20.3% 89.3%',
  Steel_Quantity_Calculation_of_Column_Excel_Sheet_znqtsl: '18.6% 9.3%, 24.7% 5.8%, 81.4% 10.3%, 81.4% 89%, 24.7% 92.5%, 18.6% 89.5%',
  Footing_Steel_Quantity_Calculation_Excel_Sheet_b2skhx: '21.9% 9.8%, 27.2% 7%, 78.3% 12.3%, 78.3% 88.5%, 27.2% 92.6%, 21.9% 90.1%',
};

const outlineFor = (image: string) => Object.entries(BOX_OUTLINES).find(([name]) => image.includes(name))?.[1];

/** Excel sheets sold at one plain price use this page. Live offers and several plans need the full buying panel. */
// eslint-disable-next-line react-refresh/only-export-components
export const usesSheetView = (product: Product) => {
  const plans = buildAccessPlans(product);
  return (
    product.categorySlug === 'excel-sheet-files' &&
    !hasLiveWindow(product) &&
    plans.length === 1 &&
    plans[0].priceINR > 0
  );
};

const SampleTable: React.FC<{ samples: SheetSample[]; active: number; onPick: (index: number) => void }> = ({
  samples,
  active,
  onPick,
}) => {
  const sample = samples[active];
  const last = sample.columns.length - 1;
  const isAmount = (index: number) => index === last || sample.columns[index] === '₹';
  const cell = 'border border-[#DBE1E8] px-2 py-1.5 sm:px-3';
  const rowHead = 'w-7 border border-[#DBE1E8] bg-[#F3F5F7] text-center text-xs font-normal text-[#5C6880] sm:w-10';

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-[#C3CCD9] bg-white shadow-xl shadow-[#0D1B2A]/10">
      <p className="bg-[#1D7044] px-4 py-2.5 text-sm font-semibold text-white">Sample result</p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13px] tabular-nums sm:text-[15px]">
          <thead>
            <tr>
              <th scope="col" className={rowHead}>1</th>
              {sample.columns.map((column, index) => (
                <th key={index} scope="col" className={`${cell} font-bold ${isAmount(index) ? 'text-right' : ''}`}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sample.rows.map((row, rowIndex) => (
              <tr key={row[0]}>
                <td className={rowHead}>{rowIndex + 2}</td>
                {row.map((value, index) => (
                  <td key={index} className={`${cell} ${/^[\d.,]+ (mm|m|kg)$/.test(value) ? 'whitespace-nowrap' : ''} ${isAmount(index) ? 'text-right' : ''}`}>
                    {value}
                  </td>
                ))}
              </tr>
            ))}
            {sample.sums.map(([label, value], index) => (
              <tr
                key={label}
                className={index === sample.sums.length - 1 ? 'bg-[#FFB81C] font-extrabold' : ''}
              >
                <td className={rowHead}>{sample.rows.length + index + 2}</td>
                <td colSpan={last} className={cell}>{label}</td>
                <td className={`${cell} whitespace-nowrap text-right`}>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex bg-[#F3F5F7] text-sm font-semibold">
        {samples.map((item, index) => (
          <button
            key={item.tab}
            type="button"
            aria-pressed={index === active}
            onClick={() => onPick(index)}
            className={`min-h-11 cursor-pointer border-b-3 px-5 ${
              index === active ? 'border-[#1D7044] bg-white text-[#1D7044]' : 'border-transparent text-[#56627A] hover:text-[#0D1B2A]'
            }`}
          >
            {item.tab}
          </button>
        ))}
      </div>
    </div>
  );
};

interface SheetProductViewProps {
  product: Product;
  totalViews?: number;
}

/** Product page for Excel sheets: price and Buy first, then a worked sample, steps and short answers. */
export const SheetProductView: React.FC<SheetProductViewProps> = ({ product, totalViews = 0 }) => {
  const { addOnce, inCart, priceOf, goToCheckout } = useQuickBuy();
  const [sampleIndex, setSampleIndex] = useState(0);
  const sampleRef = useRef<HTMLElement>(null);

  const content = product.slug ? SHEET_CONTENT[product.slug] : undefined;
  const sample = content?.samples[sampleIndex];
  const reviews = reviewStats(product);
  const price = priceOf(product);
  const compare = buildAccessPlans(product)[0]?.compareINR ?? 0;
  const added = inCart(product);
  const lead = content?.lead || plainText(product.shortDescription);
  const [title, ...subtitle] = product.name.split(' – ');
  const images = (product.images || []).filter(Boolean);
  const outline = images.length === 1 && !product.videoUrl?.trim() ? outlineFor(images[0]) : undefined;
  const faqs = filledFaqs(product).length ? [] : content?.faqs || [];

  const buyNow = () => {
    addOnce([product]);
    goToCheckout();
  };
  const showSample = (index: number) => {
    setSampleIndex(index);
    sampleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const facts = content
    ? [
        ['You get', content.youGet],
        ['Opens in', 'Microsoft Excel'],
        ['You can edit', content.youCanEdit],
        ['Delivery', 'Digital download after payment'],
      ]
    : [];

  const cartButton = added ? (
    <Link to="/cart" className={`${SECONDARY} border-emerald-700 text-emerald-800`}>
      <Check className="h-5 w-5" aria-hidden="true" />
      View cart
    </Link>
  ) : (
    <button type="button" onClick={() => addOnce([product])} className={SECONDARY}>
      Add to cart
    </button>
  );

  return (
    <div className="bg-white text-[#0D1B2A]">
      <section className={`${WIDTH} grid items-start gap-5 pb-10 pt-4 sm:pt-6 lg:grid-cols-[1.08fr_1fr] lg:gap-14 lg:pb-16`}>
        <div className="min-w-0">
          {outline ? (
            <div className="flex h-[300px] items-center justify-center overflow-hidden rounded-2xl bg-[#FFB81C] sm:h-[520px]">
              <img
                src={images[0]}
                alt={product.name}
                fetchPriority="high"
                className="aspect-square h-[310px] max-w-none sm:h-[530px]"
                style={{ clipPath: `polygon(${outline})` }}
              />
            </div>
          ) : (
            <ProductGallery images={product.images} title={product.name} videoUrl={product.videoUrl} />
          )}
          {content && (
            <div className={`mt-2 grid gap-2 sm:mt-3 sm:gap-3 ${content.samples.length > 1 ? 'grid-cols-2' : ''}`}>
              {content.samples.map((item, index) => (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => showSample(index)}
                  className={`min-h-12 cursor-pointer rounded-lg border-2 border-[#DFE4EE] bg-white px-3 text-sm font-semibold transition-colors hover:border-[#0D1B2A] sm:min-h-14 sm:text-base ${FOCUS}`}
                >
                  See the {item.tab} sample
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0">
          <h1>
            <span className="font-display! block text-4xl font-extrabold leading-none sm:text-[3.25rem]">{title}</span>
            {subtitle.length > 0 && (
              <span className="mt-2 block text-base font-semibold text-[#56627A] sm:text-lg">{subtitle.join(' – ')}</span>
            )}
          </h1>
          {lead && <p className="mt-3 max-w-[38em] text-base text-[#36425A] sm:text-lg">{lead}</p>}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#56627A]">
            <a href="#reviews" className="font-semibold text-[#0D1B2A] underline underline-offset-4">
              {reviews ? `★ ${reviews.rating.toFixed(1)} (${reviews.count} review${reviews.count === 1 ? '' : 's'})` : 'Write the first review'}
            </a>
            {totalViews > 0 && <span>{totalViews.toLocaleString('en-IN')} views</span>}
            {(product.downloadsCount || 0) > 0 && <span>{(product.downloadsCount || 0).toLocaleString('en-IN')} downloads</span>}
          </p>

          <div className="mb-4 mt-4 flex flex-wrap items-baseline gap-x-3 sm:mt-5">
            <span className="font-display! text-[3.4rem] font-extrabold leading-none sm:text-[4.25rem]">{rupees(price)}</span>
            {compare > price && <span className="text-lg text-[#56627A] line-through">{rupees(compare)}</span>}
            <span className="text-sm text-[#56627A] sm:text-base">One-time payment, 18% GST added at checkout</span>
          </div>

          {product.isOutOfStock ? (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 font-bold text-rose-700">Out of stock</p>
          ) : (
            <>
              <div className="hidden grid-cols-[1.3fr_1fr] gap-3 sm:grid">
                <button type="button" onClick={buyNow} className={PRIMARY}>Buy now</button>
                {cartButton}
              </div>
              {createPortal(
                <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-[auto_1fr_1.2fr] items-center gap-2.5 border-t border-[#DFE4EE] bg-white px-4 pb-[max(0.625rem,env(safe-area-inset-bottom,0px))] pt-2.5 text-[#0D1B2A] shadow-[0_-6px_20px_rgba(13,27,42,0.1)] sm:hidden">
                  <span className="font-display! pr-1 text-3xl font-extrabold leading-none">{rupees(price)}</span>
                  {cartButton}
                  <button type="button" onClick={buyNow} className={PRIMARY}>Buy now</button>
                </div>,
                document.body,
              )}
            </>
          )}

          <p className="text-[15px] font-semibold sm:mt-4">
            Question first?{' '}
            <a
              href={`https://wa.me/918807423228?text=${encodeURIComponent(`Hi, I am interested in ${product.name}`)}`}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-[#25D366] decoration-3 underline-offset-4"
            >
              Ask on WhatsApp
            </a>
          </p>

          {facts.length > 0 && (
            <dl className="mt-5 border-t border-[#DFE4EE] text-[15px]">
              {facts.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[100px_1fr] border-b border-[#DFE4EE] py-2.5 sm:grid-cols-[130px_1fr]">
                  <dt className="text-[#56627A]">{label}</dt>
                  <dd className="font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="mt-4">
            <ProductShareButtons productName={product.name} variant="inline" />
          </div>
        </div>
      </section>

      {content && sample && (
        <>
          <section ref={sampleRef} className="scroll-mt-32 bg-[#EEF1F8] py-11 lg:scroll-mt-44 lg:py-[4.5rem]">
            <div className={`${WIDTH} grid items-center gap-7 lg:grid-cols-[1fr_1.55fr] lg:gap-14`}>
              <div className="min-w-0">
                <h2 className={HEADING}>See the result before you buy</h2>
                <p className="mt-4 text-base text-[#36425A] sm:text-lg">{sample.intro}</p>
                <div className="mt-5 inline-block rounded-xl bg-[#FFB81C] px-5 pb-3 pt-4 sm:mt-7 sm:px-6">
                  <p className="font-semibold">{sample.totalLabel}</p>
                  <p className="font-display! mt-1 text-[3.25rem] font-extrabold leading-none sm:text-7xl">{sample.total}</p>
                </div>
              </div>
              <SampleTable samples={content.samples} active={sampleIndex} onPick={setSampleIndex} />
            </div>
          </section>

          <section className={`${WIDTH} grid gap-7 py-11 lg:grid-cols-[1fr_1.55fr] lg:gap-14 lg:py-[4.5rem]`}>
            <h2 className={HEADING}>Three steps to your estimate</h2>
            <ol>
              {content.steps.map(([step, note], index) => (
                <li key={step} className="grid grid-cols-[48px_1fr] border-b border-[#DFE4EE] py-4 first:pt-0 sm:grid-cols-[56px_1fr]">
                  <span aria-hidden="true" className="font-display! text-4xl font-extrabold leading-none">{index + 1}</span>
                  <span>
                    <span className="block text-lg font-bold">{step}</span>
                    <span className="text-[#36425A]">{note}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {faqs.length > 0 && (
            <section className={`${WIDTH} pb-11 lg:pb-16`}>
              <h2 className={HEADING}>Before you buy</h2>
              <dl className="mt-6 grid gap-x-14 gap-y-6 sm:grid-cols-2">
                {faqs.map(([question, answer]) => (
                  <div key={question}>
                    <dt className="text-lg font-bold">{question}</dt>
                    <dd className="mt-1 text-[#36425A]">{answer}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default SheetProductView;
