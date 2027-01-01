import AnnouncementBar from '../components/layout/AnnouncementBar';
import Header from '../components/layout/Header';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import HeroSection from '../components/home/HeroSection';
import NewProductsTicker from '../components/home/NewProductsTicker';
import EstimateKitSection from '../components/home/EstimateKitSection';
import HomeBanners from '../components/home/HomeBanners';
import SoftwareCollection from '../components/home/SoftwareCollection';
import BestSellersSection from '../components/home/BestSellersSection';
import NewArrivalsSection from '../components/home/NewArrivalsSection';
import HomeProductShowcase from '../components/home/HomeProductShowcase';
import HomeReviewsSection from '../components/home/HomeReviewsSection';
import TrustedBrandsSection from '../components/home/TrustedBrandsSection';
import WhatsAppButton from '../components/common/WhatsAppButton';
import AuthSuccessBanner from '../components/common/AuthSuccessBanner';

export const HomePage = () => {
  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col font-sans selection:bg-[#F5A623] selection:text-white">
      <AuthSuccessBanner />
      {/* Fixed Sticky Top Header */}
      <header className="sticky top-0 z-50 w-full shadow-md">
        {/* Top Announcement Bar */}
        <AnnouncementBar />

        {/* Main White Header */}
        <Header />

        {/* Navigation Bar */}
        <Navbar />
      </header>

      {/* Main Content */}
      <main className="flex-grow">
        {/* Moving list of the latest products */}
        <NewProductsTicker />

        <HomeBanners />
        <HeroSection />

        {/* New Products */}
        <NewArrivalsSection />

        {/* Slab calculator and the estimating sheets */}
        <EstimateKitSection />

        {/* 2. All Category Icons Grid */}
        <SoftwareCollection />

        {/* 3. Best Sellers */}
        <BestSellersSection />

        {/* 5. Interactive Filterable Product Showcase (All Products, Best Sellers, Newly Arrived, AutoCAD, Revit, Excel Sheets, etc.) */}
        <HomeProductShowcase />

        {/* 6. Verified Customer Reviews */}
        <HomeReviewsSection />

        {/* 7. Moving brand logos */}
        <TrustedBrandsSection />
      </main>

      {/* Footer */}
      <Footer />

      {/* Floating WhatsApp Button */}
      <WhatsAppButton />
    </div>
  );
};

export default HomePage;
