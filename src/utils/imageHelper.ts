import { Product } from "../types";

export const DEFAULT_FALLBACK_IMG =
  "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=600&q=80";

/**
 * Resolves the best display image for a product.
 * Priority 1: Custom uploaded photo or custom image URL saved by Manager.
 * Priority 2: Built-in curated food photo matching the item name/category.
 */
export const getProductImage = (product: Pick<Product, "name" | "category" | "imageUrl">): string => {
  if (product.imageUrl && product.imageUrl.trim().length > 0) {
    return product.imageUrl.trim();
  }
  return getDefaultFoodImage(product.name, product.category);
};

export const getDefaultFoodImage = (name: string, category: string): string => {
  const normName = name.toLowerCase();
  const normCat = category.toLowerCase();

  // High-priority specific overrides
  if (normName.includes("spicy shanaga pappu") || normName.includes("shanaga pappu fry")) {
    return "https://res.cloudinary.com/dplgcubw5/image/upload/f_auto,q_auto,w_600/v1781761316/WhatsApp_Image_2026-06-18_at_10.00.04_AM_fpdwvp.jpg";
  }
  if (normName.includes("pachhi mirchi garelu") || normName.includes("pachi mirchi garelu") || normName.includes("mirchi garelu")) {
    return "https://encrypted-tbn3.gstatic.com/images?q=tbn:ANd9GcRh5uH-zlkCR7BLzdMTujfe49VoSRMPhWnut4pghKLuWnYd1IC8";
  }

  // Garelu specific matches
  if (normName.includes("shanaga")) {
    return "https://www.telanganapindivantalu.in/wp-content/uploads/2019/12/Karabilallu-pappu.jpg";
  }
  if (normName.includes("palli garelu")) {
    return "https://www.distacart.com/cdn/shop/products/4lFmQ23PA3_1280x.jpg?v=1623155331";
  }
  if (normName.includes("pappu garelu") || normName.includes("garelu")) {
    return "https://dpfoods.in/wp-content/uploads/2025/01/11.png";
  }

  // Sakinalu match
  if (normName.includes("karam sakinalu")) {
    return "https://www.karkarafoods.com/media/items/Karam%20Sakinalu/telangana-snack-karam-sakinalu-main.jpeg";
  }
  if (normName.includes("sakinalu")) {
    return "https://study4sure.com/wp-content/uploads/2026/01/sakinalu-1024x576.jpg";
  }

  // Murukulu & Karapusa matches
  if (normName.includes("salted murukulu")) {
    return "https://5.imimg.com/data5/SELLER/Default/2021/9/ZU/PA/PM/51213938/butter-salted-murukku-chakli-500x500.jpg";
  }
  if (normName.includes("karam murukulu")) {
    return "https://i.ytimg.com/vi/FMnZhYHB3gE/hqdefault.jpg";
  }
  if (normName.includes("karapusa")) {
    return "https://5.imimg.com/data5/LV/LQ/MY-24852937/sev-namkeen-1000x1000.jpg";
  }
  if (normName.includes("chegodilu") || normName.includes("pappu chegodilu")) {
    return "https://i.ytimg.com/vi/uaEtIocWY8o/maxresdefault.jpg";
  }

  // Sweets
  if (normName.includes("boondi laddu")) {
    return "https://cookingfromheart.com/wp-content/uploads/2019/10/Boondi-Laddu-1.jpg";
  }
  if (normName.includes("badusha")) {
    return "https://www.shutterstock.com/image-photo/balushahi-makhan-bada-indian-sweet-260nw-1076800412.jpg";
  }
  if (normName.includes("burelu")) {
    return "https://res.cloudinary.com/dplgcubw5/image/upload/f_auto,q_auto,w_600/v1781714903/burelu_scbbad.jpg";
  }
  if (normName.includes("kobbariladdu") || normName.includes("kobbari laddu") || normName.includes("coconut")) {
    return "https://tse4.mm.bing.net/th/id/OIP.63XwyL1xmd72EborhbjPwQHaGK?r=0&pid=ImgDet&w=184&h=153&c=7&dpr=1.3&o=7&rm=3";
  }
  if (normName.includes("ravva laddu")) {
    return "https://tse1.explicit.bing.net/th/id/OIP.I1yz2qwQ-dpRact-oE63vAHaE7?r=0&rs=1&pid=ImgDetMain&o=7&rm=3";
  }
  if (normName.includes("chekkari karijelu")) {
    return "https://i.pinimg.com/736x/a4/6f/0e/a46f0eefadc51894bdced0b946b53ce0.jpg";
  }
  if (normName.includes("bellam karijelu")) {
    return "https://thedesifood.com/media/Almond%20House%20Bellam%20Kajjikayalu,%20250%20g-1.webp";
  }
  if (normName.includes("chekkari gavvalu")) {
    return "https://i.ytimg.com/vi/xO-VIopAEGw/maxresdefault.jpg";
  }
  if (normName.includes("bellam gavvalu")) {
    return "https://tse2.mm.bing.net/th/id/OIP.8J7TXR_QqoXXmsDXy0uEZgHaEb?r=0&w=800&h=479&rs=1&pid=ImgDetMain&o=7&rm=3";
  }
  if (normName.includes("nuvvula laddu") || normName.includes("nuvvulu laddu") || normName.includes("sesame")) {
    return "https://foodiesterminal.com/wp-content/uploads/2020/01/til-gud-laddu-1.jpg";
  }
  if (normName.includes("palli laddu")) {
    return "https://cpimg.tistatic.com/05141512/b/4/Kadalai-Mittai.jpg";
  }
  if (normName.includes("nuvvulu & pallilu laddu") || normName.includes("nuvvulu & pallilu")) {
    return "https://i.pinimg.com/736x/38/72/65/3872658d34ea30d80184e9d5fafe954f.jpg";
  }
  if (normName.includes("ragi bellam") || normName.includes("raagi bellam")) {
    return "https://pappaladabba.com/wp-content/uploads/2023/10/1000-X-1000-v01-bsn.jpg";
  }
  if (normName.includes("minapa bellam")) {
    return "https://4.bp.blogspot.com/-pcwSLrQtyDk/ULTYDOoLotI/AAAAAAAAD7Y/YGamq6qPNNM/s1600/P1060644.JPG";
  }
  if (normName.includes("pesara bellam")) {
    return "https://1.bp.blogspot.com/_Y0frr_D4Cj4/TKoZDohQIqI/AAAAAAAAApo/NSCu_akhI5M/s1600/DSC08764.JPG";
  }
  if (normName.includes("sunnundalu")) {
    return "https://theyummydelights.com/wp-content/uploads/2021/09/peanut-ladoo-recipe-720x720.jpg";
  }
  if (normName.includes("sabudhana fry") || normName.includes("sabudhana")) {
    return "https://5.imimg.com/data5/SELLER/Default/2023/10/353313680/RM/XE/ON/128182712/dsc00844-500x500.jpg";
  }
  if (normName.includes("spicy boondi") || normName.includes("boondi")) {
    return "https://i.ytimg.com/vi/KQeGjaCLzHc/maxresdefault.jpg";
  }
  if (normName.includes("spicy palli") || normName.includes("palli")) {
    return "https://img.onmanorama.com/content/dam/mm/en/food/recipe/images/2021/11/22/masala-kappalandi.jpg?w=1120&h=583";
  }
  if (normName.includes("makka pottu") || normName.includes("corn flakes")) {
    return "https://5.imimg.com/data5/UN/HY/MY-10407558/corn-flakes-mixture-500x500.png";
  }
  if (normName.includes("salted mungdhal") || normName.includes("moong dal") || normName.includes("mungdhal") || normName.includes("moongdal")) {
    return "https://5.imimg.com/data5/SELLER/Default/2022/7/ZV/YQ/XL/86436838/salted-moong-dal-namkeen-1000x1000.jpg";
  }
  if (normName.includes("paper chuda") || normName.includes("atukulu") || normName.includes("chuda")) {
    return "https://i.ytimg.com/vi/0WfFbyQKbr0/maxresdefault.jpg";
  }

  if (normName.includes("tomato pickle")) {
    return "https://m.media-amazon.com/images/I/618FlTMxrjL._SL1280_.jpg";
  }
  if (normName.includes("kakarakaya pickle")) {
    return "https://tse4.mm.bing.net/th/id/OIP.UTPqcuykE2bOE0CnBMzqsAHaEo?r=0&rs=1&pid=ImgDetMain&o=7&rm=3";
  }
  if (normName.includes("mango allam pickle")) {
    return "https://5.imimg.com/data5/IZ/FS/FT/SELLER-105950955/mango-allam-avakaya-pickle-1000x1000.jpg";
  }
  if (normName.includes("mango pickle")) {
    return "https://tiimg.tistatic.com/fp/1/007/913/easy-to-digest-good-in-taste-mango-pickle-with-no-artificial-colors-and-no-preservatives-775.jpg";
  }
  if (normName.includes("pulihora pickle")) {
    return "https://i.ytimg.com/vi/0szaDieKqpY/maxresdefault.jpg";
  }
  if (normName.includes("chicken boneless")) {
    return "https://tse3.mm.bing.net/th/id/OIP.7kuP_XwSwvcHNRnbvuod_QHaHa?r=0&rs=1&pid=ImgDetMain&o=7&rm=3";
  }
  if (normName.includes("chicken with bone")) {
    return "https://tse4.mm.bing.net/th/id/OIP.S89vjkmDYwGMMMLRRCDxqgHaHu?r=0&rs=1&pid=ImgDetMain&o=7&rm=3";
  }
  if (normName.includes("mutton boneless")) {
    return "https://prepmypickle.com/wp-content/uploads/2025/03/Mutton-Pickle.webp";
  }
  if (normName.includes("mutton with bone")) {
    return "https://anumoluhomefoods.com/wp-content/uploads/2025/07/mutton-bone-pickle.webp";
  }
  if (normName.includes("fish pickle") || normName.includes("koramenu")) {
    return "https://5.imimg.com/data5/ANDROID/Default/2022/1/ZG/CF/RB/145196166/product-jpeg-500x500.jpg";
  }
  if (normName.includes("laddu")) {
    return "https://images.unsplash.com/photo-1541532713592-79a0317b6b77?auto=format&fit=crop&w=600&q=80";
  }

  // Fallbacks by category
  if (normCat === "garelu") {
    return "https://dpfoods.in/wp-content/uploads/2025/01/11.png";
  }
  if (normCat === "sakinalu") {
    return "https://study4sure.com/wp-content/uploads/2026/01/sakinalu-1024x576.jpg";
  }
  if (normCat === "murukulu") {
    return "https://5.imimg.com/data5/SELLER/Default/2021/9/ZU/PA/PM/51213938/butter-salted-murukku-chakli-500x500.jpg";
  }
  if (normCat === "sweets") {
    return DEFAULT_FALLBACK_IMG;
  }
  if (normCat === "sunnundalu") {
    return DEFAULT_FALLBACK_IMG;
  }
  if (normCat === "mixtures") {
    return "https://5.imimg.com/data5/SELLER/Default/2023/10/353313680/RM/XE/ON/128182712/dsc00844-500x500.jpg";
  }
  if (normCat === "pickles") {
    return "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=600&q=80";
  }

  return DEFAULT_FALLBACK_IMG;
};

/**
 * Compresses an uploaded image file cleanly in the browser to a compact JPEG data URL
 * (max 640px dimension, <= ~180KB) so it loads rapidly on mobile and stores reliably in cloud sync.
 */
export const compressImageFile = (file: File, maxDimension = 640): Promise<string> => {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please select a valid image file (JPG, PNG, or WebP)."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not decode the selected image."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Image processing is unavailable in this browser."));
          return;
        }

        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Try quality 0.78 first, step down if still large
        let quality = 0.78;
        let dataUrl = canvas.toDataURL("image/jpeg", quality);
        while (dataUrl.length > 260000 && quality > 0.45) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }

        if (dataUrl.length > 320000) {
          reject(new Error("Image is too large even after compression. Please pick a smaller photo."));
          return;
        }

        resolve(dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
};
