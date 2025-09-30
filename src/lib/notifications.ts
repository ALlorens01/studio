import type { AppNotification } from './types';

// This is a simple in-memory store for notifications.
// In a real application, this would be a persistent store like a database
// and a real-time notification service (e.g., using WebSockets).

let notifications: AppNotification[] = [];

type Subscription = (notifications: AppNotification[]) => void;
const subscribers = new Set<Subscription>();

function notifySubscribers() {
    subscribers.forEach(sub => sub([...notifications]));
}

export const notificationsStore = {
    get: () => [...notifications],
    subscribe: (callback: Subscription) => {
        subscribers.add(callback);
        callback([...notifications]); // Immediately send current state
        return {
            unsubscribe: () => {
                subscribers.delete(callback);
            }
        };
    }
};

export function addNotification(notification: AppNotification) {
    notifications = [notification, ...notifications];
    notifySubscribers();
}

export function markNotificationAsRead(notificationId: string) {
    notifications = notifications.map(n => 
        n.id === notificationId ? { ...n, read: true } : n
    );
    notifySubscribers();
}
