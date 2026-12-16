import type { RouteRecordRaw } from 'vue-router'
import LandingPage from './views/LandingPage.vue'
import VendorsPage from './views/VendorsPage.vue'
import LandingLayout from './layout/LandingLayout.vue'

export const landingRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    component: LandingLayout,
    children: [
      {
        path: '',
        name: 'home',
        component: LandingPage,
      },
      {
        path: '/browse-vendors',
        name: 'browse_vendors',
        component: VendorsPage,
      },
    ],
  },
]
