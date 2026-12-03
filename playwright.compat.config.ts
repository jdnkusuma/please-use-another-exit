import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Run the escape on the three browser engines without applying Chromium device flags to Firefox.
export default defineConfig({
  ...base,
  testMatch:/last-showing-(m2|compat)\.spec\.ts/,
  timeout:60_000,
  use:{baseURL:'http://localhost:4173',viewport:{width:360,height:640}},
  projects:['chromium','firefox','webkit'].map(name=>({name,use:{browserName:name as 'chromium'|'firefox'|'webkit'}})),
});
