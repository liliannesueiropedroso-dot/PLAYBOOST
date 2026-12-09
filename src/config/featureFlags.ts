export interface FeatureFlags {
  sdk: boolean;
  ads: boolean;
  payments: boolean;
}

export const FEATURE_FLAGS: FeatureFlags = {
  sdk: false,
  ads: false,
  payments: false,
};

export const REVENUE_SHARE = {
  developerPercent: 75,
  platformPercent: 25,
  minPayoutUsd: 50,
} as const;

export const ADMIN_EMAIL = 'reinatorrez001@gmail.com';
export const ENGINE_VERSION = 'Nexus Engine 2.4';
export const SDK_VERSION = '0.9.0-stub';
