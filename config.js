export const SITE_CONFIG = {
  brandName: "Prodigy's Creation",
  founderName: "R. Dinesh",
  features: {
    enable3D: true,      // Enabled in Phase 2
    enableAudio: false   // Enabled in Phase 6
  },
  location: {
    city: "Salem",
    region: "Tamil Nadu",
    country: "IN",
    areaServed: ["Salem", "Namakkal", "Tamil Nadu", "India"]
  },
  // REQUIRED: gate fails if missing (domain falls back to process.env.VERCEL_PROJECT_PRODUCTION_URL at build)
  required: {
    whatsappNumber: "919361905070",
    phoneDisplay: "+91 93619 05070",
    phoneTel: "+919361905070",
    domain: "" // Set custom domain here (e.g. "https://prodigyscreation.in"); falls back to VERCEL_PROJECT_PRODUCTION_URL
  },
  // OPTIONAL: any value left as TODO_ or empty is OMITTED from output, never faked
  optional: {
    email: "TODO_EMAIL",
    hours: "TODO_BUSINESS_HOURS",
    paymentTerms: "TODO_PAYMENT_TERMS",
    social: {
      github: "https://github.com/rdineshd176-png",
      linkedin: "TODO_LINKEDIN_URL",
      instagram: "TODO_INSTAGRAM_URL"
    },
    pilotOffer: {
      enabled: true,
      headline: "TODO_PILOT_HEADLINE",
      details: "TODO_PILOT_DETAILS"
    },
    proof: {
      testimonials: [],
      googleReviewsUrl: ""
    },
    analytics: {
      provider: "none", // "plausible" | "umami" | "none"
      siteId: "",
      host: ""          // e.g. "https://plausible.io"
    }
  },
  packages: [
    {
      id: "starter",
      tier: "Starter",
      name: "Fast Landing Page",
      price: "TODO_PRICE_STARTER",
      timeline: "TODO_DAYS_STARTER",
      features: [
        "1-page custom mobile-first design",
        "WhatsApp, phone and enquiry form",
        "Google Maps location embed",
        "Built with local SEO best practices"
      ]
    },
    {
      id: "business",
      tier: "Most Popular",
      name: "Business & Booking Site",
      price: "TODO_PRICE_BUSINESS",
      timeline: "TODO_DAYS_BUSINESS",
      featured: true,
      features: [
        "Multi-section site for clinics, gyms or shops",
        "Booking or trial-pass enquiry flow",
        "Fast 2D motion and photo gallery",
        "Built with local SEO best practices"
      ]
    },
    {
      id: "flagship",
      tier: "Flagship",
      name: "Interactive 3D Experience",
      price: "TODO_PRICE_FLAGSHIP",
      timeline: "TODO_DAYS_FLAGSHIP",
      features: [
        "Custom interactive 3D space or product",
        "Automatic Fast mode fallback for older phones",
        "Bespoke typography and brand storytelling",
        "Priority launch and handover support"
      ]
    }
  ]
};
