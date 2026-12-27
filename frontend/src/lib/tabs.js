/** Вкладки нижней панели. Остальные экраны открываются поверх них. */
export const TABS = [
    { path: '/', icon: 'tower', name: 'game' },
    { path: '/leaderboard', icon: 'trophy', name: 'records' },
    { path: '/profile', icon: 'person', name: 'profile' },
];
export const isTab = path => TABS.some(tab => tab.path === path);
