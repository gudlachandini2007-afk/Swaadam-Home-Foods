import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from "firebase/auth";
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from "firebase/firestore";
import { auth, googleProvider, db } from "../firebase";
import { Order, Review, Product } from "../types";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const AUTHORIZED_MANAGER_EMAILS = [
  "gudla.chandini2007@gmail.com",
  "thukuntlamanojrao@gmail.com",
];

export const isAuthorizedManagerUser = (user: FirebaseUser | null | undefined): boolean => {
  if (!user?.email) return false;
  return AUTHORIZED_MANAGER_EMAILS.includes(user.email.toLowerCase());
};

// Sanitize a Product record to strictly match firebase-blueprint.json & firestore.rules
const sanitizeProductForFirestore = (product: Product): Record<string, unknown> => {
  const clean: Record<string, unknown> = {
    id: String(product.id).slice(0, 128),
    name: String(product.name || "Untitled Item").trim().slice(0, 120),
    category: String(product.category || "SWEETS").slice(0, 40),
    price: Math.max(0, Math.min(100000, Number(product.price) || 0)),
    description: String(product.description || "Fresh homecooked delicacy").slice(0, 1000),
    isAvailable: Boolean(product.isAvailable),
    updatedAt: product.updatedAt || new Date().toISOString(),
  };

  if (
    product.estimatedDays !== undefined &&
    product.estimatedDays !== null &&
    !Number.isNaN(Number(product.estimatedDays))
  ) {
    clean.estimatedDays = Math.max(0, Math.min(60, Number(product.estimatedDays)));
  }

  if (typeof product.imageUrl === "string" && product.imageUrl.trim().length > 0) {
    clean.imageUrl = product.imageUrl.trim().slice(0, 350000);
  }

  if (product.isDeleted === true) {
    clean.isDeleted = true;
  }

  return clean;
};

// User authentication helpers
export const signInWithGoogle = async (): Promise<FirebaseUser | null> => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    if (user) {
      const userRef = doc(db, "users", user.uid);
      await setDoc(
        userRef,
        {
          uid: user.uid,
          email: user.email || "",
          displayName: user.displayName || "Customer",
          photoURL: user.photoURL || "",
          lastLogin: new Date().toISOString(),
        },
        { merge: true }
      );
    }
    return user;
  } catch (error) {
    console.error("Firebase Google Sign-In error:", error);
    throw error;
  }
};

export const logoutUser = async (): Promise<void> => {
  await signOut(auth);
};

export const subscribeToAuth = (callback: (user: FirebaseUser | null) => void) => {
  return onAuthStateChanged(auth, callback);
};

// Real-time Firestore Products Subscription (Live for all customers worldwide)
export const subscribeToFirestoreProducts = (callback: (products: Product[]) => void) => {
  try {
    const productsRef = collection(db, "products");
    const q = query(productsRef, limit(200));
    return onSnapshot(
      q,
      (snapshot) => {
        const cloudProducts: Product[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Product;
          cloudProducts.push({ ...data, id: data.id || docSnap.id });
        });
        callback(cloudProducts);
      },
      (err) => {
        console.warn("Firestore products subscription warning:", err);
      }
    );
  } catch (error) {
    console.warn("Error setting up Firestore products subscription:", error);
    return () => {};
  }
};

// Save or update a complete product in Firestore (visible live to everyone)
export const saveProductToFirestore = async (product: Product): Promise<boolean> => {
  const path = `products/${product.id}`;
  try {
    const prodRef = doc(db, "products", product.id);
    const payload = sanitizeProductForFirestore(product);
    await setDoc(prodRef, payload);
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
};

// Soft-delete built-in products or hard-delete custom products in Firestore
export const deleteProductFromFirestore = async (product: Product): Promise<boolean> => {
  const path = `products/${product.id}`;
  try {
    const prodRef = doc(db, "products", product.id);
    if (product.id.startsWith("item_")) {
      await deleteDoc(prodRef);
    } else {
      const payload = sanitizeProductForFirestore({
        ...product,
        isDeleted: true,
        updatedAt: new Date().toISOString(),
      });
      await setDoc(prodRef, payload);
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

// Sync Products Catalog to Firestore for persistent backup
export const syncProductsToFirestore = async (products: Product[]) => {
  for (const prod of products) {
    await saveProductToFirestore(prod);
  }
  return true;
};

// Mirror individual product updates directly to Firestore (requires complete Product object)
export const updateProductInFirestore = async (
  productId: string,
  fullOrPartialProduct: Product | Partial<Product>,
  baseProduct?: Product
) => {
  const merged = {
    ...(baseProduct || {}),
    ...fullOrPartialProduct,
    id: productId,
    updatedAt: new Date().toISOString(),
  } as Product;
  return saveProductToFirestore(merged);
};

// Cloud Backup for Orders
export const saveOrderToFirestore = async (order: Order, userId?: string) => {
  try {
    const orderRef = doc(db, "orders", order.id);
    await setDoc(orderRef, {
      ...order,
      userId: userId || null,
      syncedAt: new Date().toISOString(),
      timestamp: serverTimestamp(),
    });
    return true;
  } catch (error) {
    console.error("Failed to backup order to Firestore:", error);
    return false;
  }
};

// Real-time Firestore Orders Subscription
export const subscribeToFirestoreOrders = (callback: (orders: Order[]) => void) => {
  try {
    const ordersRef = collection(db, "orders");
    const q = query(ordersRef, orderBy("createdAt", "desc"), limit(200));
    return onSnapshot(
      q,
      (snapshot) => {
        const cloudOrders: Order[] = [];
        snapshot.forEach((docSnap) => {
          cloudOrders.push(docSnap.data() as Order);
        });
        callback(cloudOrders);
      },
      (err) => {
        console.warn("Firestore orders subscription fallback to REST:", err);
      }
    );
  } catch (error) {
    console.warn("Error setting up Firestore orders subscription:", error);
    return () => {};
  }
};

// Cloud Backup for Reviews
export const saveReviewToFirestore = async (review: Review) => {
  try {
    const reviewRef = doc(db, "reviews", review.id);
    await setDoc(reviewRef, {
      ...review,
      syncedAt: new Date().toISOString(),
      timestamp: serverTimestamp(),
    });
    return true;
  } catch (error) {
    console.error("Failed to backup review to Firestore:", error);
    return false;
  }
};

// Real-time Firestore Reviews Subscription
export const subscribeToFirestoreReviews = (callback: (reviews: Review[]) => void) => {
  try {
    const reviewsRef = collection(db, "reviews");
    const q = query(reviewsRef, limit(100));
    return onSnapshot(
      q,
      (snapshot) => {
        const cloudReviews: Review[] = [];
        snapshot.forEach((docSnap) => {
          cloudReviews.push(docSnap.data() as Review);
        });
        if (cloudReviews.length > 0) {
          callback(cloudReviews);
        }
      },
      (err) => {
        console.warn("Firestore reviews subscription fallback to REST:", err);
      }
    );
  } catch (error) {
    console.warn("Error setting up Firestore reviews subscription:", error);
    return () => {};
  }
};

// Mirror individual order updates (status, deliveryOtp, deliveredAt) directly to Firestore
export const updateOrderInFirestore = async (orderId: string, updates: Partial<Order>) => {
  try {
    const orderRef = doc(db, "orders", orderId);
    await setDoc(orderRef, updates, { merge: true });
    return true;
  } catch (error) {
    console.warn("Could not sync order update directly to Firestore:", error);
    return false;
  }
};
