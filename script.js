// Firebase SDKs
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, getDoc, updateDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js';

// القاعدة الجديدة (tabibisy-cv) – لحفظ كل البيانات + Auth + Storage
const newFirebaseConfig = {
  apiKey: "AIzaSyCD9nUdc63qPaEb7TwQH1Fa-iM_ycdR7EI",
  authDomain: "tabibisy-cv.firebaseapp.com",
  databaseURL: "https://tabibisy-cv-default-rtdb.firebaseio.com",
  projectId: "tabibisy-cv",
  storageBucket: "tabibisy-cv.firebasestorage.app",
  messagingSenderId: "566408622285",
  appId: "1:566408622285:web:b415f3abbab5c244eeb984"
};

const newApp = initializeApp(newFirebaseConfig);
const auth = getAuth(newApp);
const db = getFirestore(newApp);
const storage = getStorage(newApp);

// القاعدة القديمة (tabibisy-6a57a) – لاستدعاء الأساسيات فقط (أكمل config القديمة من Firebase Console إذا مختلفة)
const oldFirebaseConfig = {
  apiKey: "AIzaSyD3UFS0-SoenZSwgcO8Rpn8ua0B5lnOjtQ",
‎  authDomain: "tabibisy-6a57a.firebaseapp.com",
‎  databaseURL: "https://tabibisy-6a57a-default-rtdb.firebaseio.com",
‎  projectId: "tabibisy-6a57a",
‎  storageBucket: "tabibisy-6a57a.firebasestorage.app",
‎  messagingSenderId: "876752432633",
‎  appId: "1:876752432633:web:5c2a82640f7015e6546128"
};

const oldApp = initializeApp(oldFirebaseConfig, 'old');
const oldDb = getFirestore(oldApp);

// Global Variables
let editStates = { basic: false, profile: false, experience: false, gallery: false, notes: false };
let dynamicLinks = [];
let clinicAddress = null;
let galleryCounter = 0;
let currentUser = null;
let existingGalleryUrls = [];
let profilePicUrl = null;

// Load User Data (الأساسيات من القديمة، باقي من الجديدة)
async function loadUserData() {
  onAuthStateChanged(auth, async (user) => {
    if (user) {
      currentUser = user;
      console.log('المستخدم مسجل الدخول (من الجديدة):', user.uid);
      try {
        // جلب الأساسيات من القديمة
        const oldUserDoc = await getDoc(doc(oldDb, "users", user.uid));
        let doctorName = 'د. الطبيب';
        let specialty = '';
        let governorate = '';
        if (oldUserDoc.exists()) {
          const oldData = oldUserDoc.data();
          doctorName = oldData.doctorName || doctorName;
          specialty = oldData.specialty || specialty;
          governorate = oldData.governorate || governorate;
          console.log('الأساسيات محملة من القديمة:', { doctorName, specialty, governorate });
        }

        const description = specialty ? `${specialty} - ${governorate}` : 'غير محدد';
        document.getElementById('doctor-name-display').textContent = doctorName;
        document.getElementById('doctor-description').textContent = description;
        document.getElementById('doctor-name-input').value = doctorName;
        document.getElementById('specialty-input').value = specialty;
        document.getElementById('governorate-input').value = governorate;
        document.getElementById('basic-info-display').innerHTML = `الاسم: ${doctorName}<br>التخصص: ${specialty}<br>المحافظة: ${governorate}`;

        // جلب باقي البيانات من الجديدة
        const newUserDoc = await getDoc(doc(db, "users", user.uid));
        if (newUserDoc.exists()) {
          const data = newUserDoc.data();

          // النبذة
          const bio = data.bio || '';
          const summaryElement = document.getElementById('profile-summary');
          const placeholder = document.getElementById('profile-placeholder');
          if (bio.trim()) {
            summaryElement.innerHTML = bio;
            if (placeholder) placeholder.style.display = 'none';
          }

          // الروابط والعنوان
          dynamicLinks = data.links || [];
          clinicAddress = data.clinicAddress || null;
          rebuildLinks();

          // الصورة الشخصية
          profilePicUrl = data.profilePicUrl || null;
          if (profilePicUrl) {
            document.getElementById('profile-pic').src = profilePicUrl;
          }

          // الخبرات
          const experiences = data.experiences || [];
          rebuildExperiences(experiences);

          // المعرض
          existingGalleryUrls = data.galleryItems ? data.galleryItems.map(item => item.url) : [];
          const galleryItems = data.galleryItems || [];
          rebuildGallery(galleryItems);

          // الرسالة
          const notes = data.notes || 'أضف رسالتك للمرضى هنا...';
          document.getElementById('notes-text').innerHTML = notes;

          console.log('باقي البيانات محملة من الجديدة:', data);
        } else {
          console.log('لا توجد بيانات مهنية في الجديدة');
        }
      } catch (error) {
        console.error('خطأ في تحميل البيانات:', error);
        alert('خطأ في تحميل البيانات. تأكد من الاتصال.');
      }
    } else {
      console.log('غير مسجل الدخول، توجيه إلى login');
      window.location.href = 'login.html';
    }
  });
}

// إعادة بناء الروابط
function rebuildLinks() {
  const actions = document.getElementById('profile-actions');
  const manager = document.getElementById('dynamic-links');
  actions.innerHTML = '';
  manager.innerHTML = '';

  if (clinicAddress) {
    const placeholder = document.getElementById('clinic-address-placeholder');
    const addrDiv = document.createElement('div');
    addrDiv.className = 'clinic-address';
    addrDiv.innerHTML = `<i class="fas fa-map-marker-alt"></i> ${clinicAddress}`;
    placeholder.appendChild(addrDiv);
    placeholder.style.display = 'block';

    const item = document.createElement('div');
    item.className = 'link-item';
    item.innerHTML = `<i class="fas fa-map-marker-alt"></i><span>عنوان العيادة: ${clinicAddress}</span><button class="delete-link-btn" id="delete-clinic">&times;</button>`;
    manager.appendChild(item);
    document.getElementById('delete-clinic').addEventListener('click', () => deleteLink('clinic', true));
  }

  dynamicLinks.forEach(link => {
    const a = document.createElement('a');
    a.href = link.url; a.target = '_blank'; a.className = `action-btn ${link.className || ''}`;
    a.innerHTML = `<i class="${link.icon}"></i> ${link.text}`;
    a.id = link.id;
    actions.appendChild(a);

    const item = document.createElement('div');
    item.className = 'link-item';
    item.innerHTML = `<i class="${link.icon}"></i><span>${link.text}: ${link.url}</span><button class="delete-link-btn" id="delete-${link.id}">&times;</button>`;
    manager.appendChild(item);
    document.getElementById(`delete-${link.id}`).addEventListener('click', () => deleteLink(link.id));
  });

  if (dynamicLinks.length === 0 && !clinicAddress) {
    actions.innerHTML = 'لا توجد روابط تواصل بعد. أضفها من نموذج الإدارة أدناه.';
    manager.innerHTML = 'لا توجد روابط مضافة بعد. ابدأ بإضافة واحدة!';
  }
}

// إعادة بناء الخبرات
function rebuildExperiences(experiences) {
  const timeline = document.getElementById('experience-timeline');
  const empty = timeline.querySelector('.empty-section');
  if (empty) empty.style.display = 'none';

  experiences.forEach((exp, index) => {
    const newItem = document.createElement('div');
    newItem.className = 'timeline-item';
    const itemId = `exp-rebuild-${index}`;
    newItem.dataset.item = itemId;
    newItem.innerHTML = `
      <button class="delete-item-btn" id="delete-exp-${itemId}">&times;</button>
      <div class="timeline-title" contenteditable="false">${exp.title}</div>
      <div class="timeline-meta" contenteditable="false">${exp.meta}</div>
      <div class="timeline-desc" contenteditable="false">${exp.desc}</div>
    `;
    timeline.appendChild(newItem);

    document.getElementById(`delete-exp-${itemId}`).addEventListener('click', () => deleteItem(newItem));
  });

  if (experiences.length === 0) {
    if (empty) empty.style.display = 'flex';
  }
}

// إعادة بناء المعرض
function rebuildGallery(galleryItems) {
  const gallery = document.getElementById('gallery-grid');
  const empty = gallery.querySelector('.empty-section');
  if (empty) empty.style.display = 'none';
  galleryCounter = galleryItems.length;

  galleryItems.forEach((item, index) => {
    galleryCounter++;
    const newItem = document.createElement('div');
    newItem.className = 'gallery-item';
    const itemId = `gallery-rebuild-${index}`;
    newItem.dataset.galleryItem = index;
    newItem.innerHTML = `
      <button class="delete-item-btn" id="delete-${itemId}">&times;</button>
      <img src="${item.url}" alt="${item.caption}">
      <input type="file" accept="image/*" class="image-input" id="input-${itemId}" style="display: none;">
      <button class="edit-gallery-img" id="edit-${itemId}"><i class="fas fa-camera"></i></button>
      <div class="gallery-caption" contenteditable="false">${item.caption}</div>
      <span class="gallery-item-lightbox" data-src="${item.url}"></span>
    `;

    const deleteBtn = newItem.querySelector(`#delete-${itemId}`);
    deleteBtn.addEventListener('click', () => deleteItem(newItem));

    const input = newItem.querySelector(`#input-${itemId}`);
    input.addEventListener('change', (e) => handleImageUpload(e, itemId));

    const editBtn = newItem.querySelector(`#edit-${itemId}`);
    editBtn.addEventListener('click', () => input.click());

    const lightboxSpan = newItem.querySelector('.gallery-item-lightbox');
    lightboxSpan.addEventListener('click', () => openLightbox(item.url));

    gallery.appendChild(newItem);
  });

  if (galleryItems.length === 0) {
    if (empty) empty.style.display = 'flex';
  }
}

// ضغط الصورة
async function compressImage(file, maxWidth = 800, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = (e) => {
      img.src = e.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        let { width, height } = img;

        if (width > height) {
          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }
        } else {
          if (height > maxWidth) {
            width = (width * maxWidth) / height;
            height = maxWidth;
          }
        }

        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob((blob) => {
          if (blob) {
            blob.name = file.name;
            resolve(blob);
          } else {
            reject(new Error('فشل في ضغط الصورة'));
          }
        }, file.type, quality);
      };
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// رفع الصورة إلى Storage (الجديدة)
async function uploadImage(file, path) {
  try {
    const compressedFile = await compressImage(file);
    const storageRef = ref(storage, path);
    const snapshot = await uploadBytes(storageRef, compressedFile);
    const url = await getDownloadURL(snapshot.ref);
    return url;
  } catch (error) {
    console.error('خطأ في رفع الصورة:', error);
    throw error;
  }
}

// حذف صورة قديمة (من الجديدة)
async function deleteImage(url) {
  try {
    const httpsRef = ref(storage, url);
    await deleteObject(httpsRef);
    console.log('تم حذف الصورة القديمة:', url);
  } catch (error) {
    console.error('خطأ في حذف الصورة:', error);
  }
}

// Save All Data (كل شيء في الجديدة، الأساسيات في القديمة)
async function saveAllData() {
  if (!confirm('هل أنت متأكد من حفظ كافة المعلومات؟ (سيتم ضغط ورفع الصور في الجديدة)')) return;

  const saveBtn = document.getElementById('save-all-btn');
  const loading = document.getElementById('save-all-loading');
  saveBtn.disabled = true;
  loading.style.display = 'block';

  try {
    // الأساسيات
    const doctorName = document.getElementById('doctor-name-input').value.trim() || document.getElementById('doctor-name-display').textContent.trim();
    const specialty = document.getElementById('specialty-input').value;
    const governorate = document.getElementById('governorate-input').value;
    const description = specialty ? `${specialty} - ${governorate}` : 'غير محدد';
    document.getElementById('doctor-description').textContent = description;
    document.getElementById('doctor-name-display').textContent = doctorName;

    // النبذة
    let bio = document.getElementById('profile-summary').innerHTML.trim();
    const bioPlaceholder = document.getElementById('profile-placeholder');
    if (bio.includes('أضف نبذتك') || !bio) {
      bio = '';
      if (bioPlaceholder) bioPlaceholder.style.display = 'inline';
    } else {
      if (bioPlaceholder) bioPlaceholder.style.display = 'none';
    }

    // الروابط والعنوان
    const links = [...dynamicLinks];
    const clinic = clinicAddress;

    // الخبرات
    const experiences = [];
    document.querySelectorAll('#experience-timeline .timeline-item').forEach(item => {
      experiences.push({
        title: item.querySelector('.timeline-title').innerHTML.trim(),
        meta: item.querySelector('.timeline-meta').innerHTML.trim(),
        desc: item.querySelector('.timeline-desc').innerHTML.trim()
      });
    });

    // المعرض
    const galleryItems = [];
    let newGalleryImages = [];
    document.querySelectorAll('#gallery-grid .gallery-item').forEach(item => {
      const img = item.querySelector('img');
      const caption = item.querySelector('.gallery-caption').innerHTML.trim();
      const input = item.querySelector('input[type="file"]');
      const isNewOrChanged = input.files && input.files[0];

      if (isNewOrChanged) {
        newGalleryImages.push({ file: input.files[0], caption, itemId: item.dataset.galleryItem });
      } else {
        const url = img.src;
        if (url && !url.startsWith('data:')) {
          galleryItems.push({ url, caption });
        }
      }
    });

    // رفع صور المعرض الجديدة
    for (let i = 0; i < newGalleryImages.length; i++) {
      const { file, caption, itemId } = newGalleryImages[i];
      const path = `gallery/${currentUser.uid}/${Date.now()}-${i + 1}.jpg`;
      const url = await uploadImage(file, path);
      galleryItems.push({ url, caption });
      if (existingGalleryUrls[i]) {
        await deleteImage(existingGalleryUrls[i]);
      }
    }

    // الصورة الشخصية
    let newProfilePicUrl = profilePicUrl;
    const profileInput = document.getElementById('profile-pic-input');
    if (profileInput.files && profileInput.files[0]) {
      const path = `user_images/${currentUser.uid}/profile-${Date.now()}.jpg`;
      newProfilePicUrl = await uploadImage(profileInput.files[0], path);
      document.getElementById('profile-pic').src = newProfilePicUrl;
      if (profilePicUrl) {
        await deleteImage(profilePicUrl);
      }
    }

    // الرسالة
    let notes = document.getElementById('notes-text').innerHTML.trim();
    if (notes.includes('أضف رسالتك')) notes = '';

    // الحفظ في الجديدة (كل شيء)
    await updateDoc(doc(db, "users", currentUser.uid), {
      doctorName,
      specialty,
      governorate,
      bio,
      links,
      clinicAddress: clinic,
      experiences,
      galleryItems,
      notes,
      profilePicUrl: newProfilePicUrl
    });

    // تحديث الأساسيات في القديمة
    await updateDoc(doc(oldDb, "users", currentUser.uid), {
      doctorName,
      specialty,
      governorate
    });

    // تحديث المتغيرات
    profilePicUrl = newProfilePicUrl;
    existingGalleryUrls = galleryItems.map(item => item.url);

    alert('تم حفظ كافة المعلومات بنجاح! (الأساسيات محدّثة في القديمتين، باقي في الجديدة)');
    console.log('الحفظ الكامل ناجح');
  } catch (error) {
    console.error('خطأ في الحفظ:', error);
    alert('خطأ في الحفظ: ' + error.message);
  } finally {
    saveBtn.disabled = false;
    loading.style.display = 'none';
  }
}

// باقي الدوال
function toggleEdit(section) {
  console.log('تحرير قسم:', section);
  const sectionEl = document.querySelector(`[data-section="${section}"]`);
  if (!sectionEl && section !== 'profile-pic' && section !== 'basic') return;

  if (section === 'profile-pic') {
    document.getElementById('profile-pic-input').click();
    return;
  }

  if (section === 'basic') {
    const inputs = document.querySelectorAll('#doctor-name-input, #specialty-input, #governorate-input');
    const display = document.getElementById('basic-info-display');
    const controls = document.getElementById('basic-controls');
    if (editStates.basic) {
      inputs.forEach(input => input.style.display = 'none');
      display.style.display = 'block';
      controls.classList.remove('active');
      editStates.basic = false;
    } else {
      inputs.forEach(input => input.style.display = 'inline-block');
      display.style.display = 'none';
      controls.classList.add('active');
      editStates.basic = true;
    }
    document.body.classList.toggle('edit-mode', editStates.basic);
    return;
  }

  const editableElements = sectionEl ? sectionEl.querySelectorAll('[contenteditable]') : [];
  const controls = document.getElementById(`${section}-controls`);
  const manager = document.getElementById('link-manager');
  const addExpForm = document.getElementById('add-experience-form');
  const addGalForm = document.getElementById('add-gallery-form');
  const actions = document.getElementById('profile-actions');

  if (editStates[section]) {
    editableElements.forEach(el => el.contentEditable = false);
    if (controls) controls.classList.remove('active');
    if (manager) manager.classList.remove('active');
    if (addExpForm) addExpForm.classList.remove('active');
    if (addGalForm) addGalForm.classList.remove('active');
    if (actions) actions.classList.remove('editing');
    document.querySelectorAll('.delete-item-btn').forEach(btn => btn.style.display = 'none');
    editStates[section] = false;
    document.body.classList.remove('edit-mode');
  } else {
    editableElements.forEach(el => el.contentEditable = true);
    if (controls) controls.classList.add('active');
    if (section === 'profile') {
      if (manager) manager.classList.add('active');
      if (actions) actions.classList.add('editing');
    }
    if (section === 'experience') {
      if (addExpForm) addExpForm.classList.add('active');
      document.querySelectorAll('.timeline-item .delete-item-btn').forEach(btn => btn.style.display = 'block');
    }
    if (section === 'gallery') {
      if (addGalForm) addGalForm.classList.add('active');
      document.querySelectorAll('.gallery-item .delete-item-btn').forEach(btn => btn.style.display = 'block');
    }
    editStates[section] = true;
    document.body.classList.add('edit-mode');
  }
}

function saveEditLocal(section) {
  console.log('حفظ محلي لقسم:', section);
  const sectionEl = document.querySelector(`[data-section="${section}"]`);
  if (sectionEl) {
    if (section === 'profile') {
      const dynamicLinksDiv = document.getElementById('dynamic-links');
      if (dynamicLinks.length > 0 || clinicAddress) dynamicLinksDiv.innerHTML = '';
    }
    if (section === 'experience' || section === 'gallery') {
      const empty = sectionEl.querySelector('.empty-section');
      if (empty && sectionEl.querySelectorAll('.timeline-item, .gallery-item').length > 0) {
        empty.style.display = 'none';
      }
    }
  }
  if (section === 'basic') {
    const doctorName = document.getElementById('doctor-name-input').value.trim() || 'د. الطبيب';
    const specialty = document.getElementById('specialty-input').value || '';
    const governorate = document.getElementById('governorate-input').value || '';
    document.getElementById('basic-info-display').innerHTML = `الاسم: ${doctorName}<br>التخصص: ${specialty}<br>المحافظة: ${governorate}`;
    document.getElementById('doctor-name-display').textContent = doctorName;
    document.getElementById('doctor-description').textContent = specialty ? `${specialty} - ${governorate}` : 'غير محدد';
  }
  toggleEdit(section);
}

function cancelEdit(section) {
  console.log('إلغاء قسم:', section);
  toggleEdit(section);
  if (section === 'basic') {
    document.getElementById('basic-info-display').style.display = 'block';
    document.querySelectorAll('#doctor-name-input, #specialty-input, #governorate-input').forEach(input => input.style.display = 'none');
  }
}

function addLink() {
  console.log('إضافة رابط');
  const type = document.getElementById('link-type').value;
  const text = document.getElementById('link-text').value.trim();
  const url = document.getElementById('link-url').value.trim();

  if (!text) {
    alert('يرجى إدخال نص الزر أو العنوان.');
    return;
  }

  if (type !== 'clinic-address' && !url) {
    alert('يرجى إدخال الرابط أو الرقم/الإحداثيات.');
    return;
  }

  const linkId = `dynamic-link-${Date.now()}`;
  const iconClass = getIconForType(type);
  const className = getClassForType(type);

  if (type === 'clinic-address') {
    const placeholder = document.getElementById('clinic-address-placeholder');
    const addressDiv = document.createElement('div');
    addressDiv.className = 'clinic-address';
    addressDiv.innerHTML = `<i class="fas fa-map-marker-alt"></i> ${text}`;
    addressDiv.id = linkId;
    placeholder.appendChild(addressDiv);
    placeholder.style.display = 'block';
    clinicAddress = { id: linkId, text, type };

    const manager = document.getElementById('dynamic-links');
    const item = document.createElement('div');
    item.className = 'link-item';
    item.innerHTML = `<i class="fas fa-map-marker-alt"></i><span>عنوان العيادة: ${text}</span><button class="delete-link-btn" id="delete-${linkId}">&times;</button>`;
    manager.innerHTML = '';
    manager.appendChild(item);

    document.getElementById(`delete-${linkId}`).addEventListener('click', () => deleteLink(linkId, true));

    document.getElementById('link-text').value = '';
    document.getElementById('link-url').value = '';
    return;
  }

  const fullUrl = generateUrl(type, url);
  const linkObj = { id: linkId, type, text, url: fullUrl, icon: iconClass, className };
  dynamicLinks.push(linkObj);

  const actions = document.getElementById('profile-actions');
  const a = document.createElement('a');
  a.href = fullUrl; a.target = '_blank'; a.className = `action-btn ${className}`;
  a.innerHTML = `<i class="${iconClass}"></i> ${text}`;
  a.id = linkId;
  actions.innerHTML = '';
  actions.appendChild(a);

  const manager = document.getElementById('dynamic-links');
  const item = document.createElement('div');
  item.className = 'link-item';
  item.innerHTML = `<i class="${iconClass}"></i><span>${text}: ${url || fullUrl}</span><button class="delete-link-btn" id="delete-${linkId}">&times;</button>`;
  manager.innerHTML = '';
  manager.appendChild(item);

  document.getElementById(`delete-${linkId}`).addEventListener('click', () => deleteLink(linkId));

  document.getElementById('link-text').value = '';
  document.getElementById('link-url').value = '';
}

function deleteLink(linkId, isAddress = false) {
  console.log('حذف رابط:', linkId);
  if (isAddress) {
    const addrDiv = document.getElementById(linkId);
    if (addrDiv) addrDiv.remove();
    clinicAddress = null;
    document.getElementById('clinic-address-placeholder').style.display = 'none';
  } else {
    const a = document.getElementById(linkId);
    if (a) a.remove();
    dynamicLinks = dynamicLinks.filter(link => link.id !== linkId);
    const actions = document.getElementById('profile-actions');
    if (dynamicLinks.length === 0) {
      actions.innerHTML = 'لا توجد روابط تواصل بعد. أضفها من نموذج الإدارة أدناه.';
    }
  }

  const managerItem = document.querySelector(`#delete-${linkId}`)?.closest('.link-item');
  if (managerItem) managerItem.remove();

  const dynamicLinksDiv = document.getElementById('dynamic-links');
  if (dynamicLinks.length === 0 && !clinicAddress) {
    dynamicLinksDiv.innerHTML = 'لا توجد روابط مضافة بعد. ابدأ بإضافة واحدة!';
  }
}

function getIconForType(type) {
  const icons = {
    whatsapp: 'fab fa-whatsapp',
    maps: 'fas fa-map-marker-alt',
    facebook: 'fab fa-facebook',
    telegram: 'fab fa-telegram',
    custom: 'fas fa-link'
  };
  return icons[type] || 'fas fa-link';
}

function getClassForType(type) {
  const classes = {
    whatsapp: 'whatsapp secondary',
    maps: 'maps secondary',
    facebook: 'facebook',
    telegram: 'telegram'
  };
  return classes[type] || '';
}

function generateUrl(type, input) {
  switch (type) {
    case 'whatsapp': return `https://wa.me/${input.replace(/[^0-9]/g, '')}`;
    case 'maps': return `https://maps.google.com/?q=${encodeURIComponent(input)}`;
    case 'facebook': return input;
    case 'telegram': return input.startsWith('https://t.me/') ? input : `https://t.me/${input}`;
    default: return input;
  }
}

function addExperience() {
  console.log('إضافة خبرة');
  const title = document.getElementById('exp-title').value.trim();
  const meta = document.getElementById('exp-meta').value.trim();
  const desc = document.getElementById('exp-desc').value.trim();

  if (!title || !meta || !desc) {
    alert('يرجى ملء جميع الحقول.');
    return;
  }

  const timeline = document.getElementById('experience-timeline');
  const empty = timeline.querySelector('.empty-section');
  if (empty) empty.style.display = 'none';

  const newItem = document.createElement('div');
  newItem.className = 'timeline-item';
  const itemId = `exp-${Date.now()}`;
  newItem.dataset.item = itemId;
  newItem.innerHTML = `
    <button class="delete-item-btn" id="delete-exp-${itemId}" style="display: none;">&times;</button>
    <div class="timeline-title" contenteditable="true">${title}</div>
    <div class="timeline-meta" contenteditable="true">${meta}</div>
    <div class="timeline-desc" contenteditable="true">${desc}</div>
  `;
  timeline.appendChild(newItem);

  const deleteBtn = document.getElementById(`delete-exp-${itemId}`);
  deleteBtn.addEventListener('click', () => deleteItem(newItem));

  document.getElementById('exp-title').value = '';
  document.getElementById('exp-meta').value = '';
  document.getElementById('exp-desc').value = '';
}

function deleteItem(item) {
  console.log('حذف عنصر');
  if (confirm('هل أنت متأكد من الحذف؟')) {
    const img = item.querySelector('img');
    if (img && img.src && !img.src.startsWith('data:')) {
      const index = parseInt(item.dataset.galleryItem) || 0;
      if (existingGalleryUrls[index]) {
        existingGalleryUrls[index] = null;
      }
    }
    item.remove();
    const parent = item.parentElement;
    if (parent.querySelectorAll('.timeline-item, .gallery-item').length === 0) {
      const empty = parent.querySelector('.empty-section');
      if (empty) empty.style.display = 'flex';
    }
  }
}

function addGalleryItem() {
  console.log('إضافة صورة');
  const fileInput = document.getElementById('new-gallery-image');
  const caption = document.getElementById('new-gallery-caption').value.trim();

  if (!fileInput.files[0] || !caption) {
    alert('يرجى اختيار صورة وإدخال وصف.');
    return;
  }

  const reader = new FileReader();
  reader.onload = function(e) {
    galleryCounter++;
    const gallery = document.getElementById('gallery-grid');
    const empty = gallery.querySelector('.empty-section');
    if (empty) empty.style.display = 'none';

    const newItem = document.createElement('div');
    newItem.className = 'gallery-item';
    const itemId = `gallery-${galleryCounter}`;
    newItem.dataset.galleryItem = galleryCounter;
    newItem.innerHTML = `
      <button class="delete-item-btn" id="delete-${itemId}" style="display: none;">&times;</button>
      <img src="${e.target.result}" alt="صورة جديدة">
      <input type="file" accept="image/*" class="image-input" id="input-${itemId}" style="display: none;">
      <button class="edit-gallery-img" id="edit-${itemId}"><i class="fas fa-camera"></i></button>
      <div class="gallery-caption" contenteditable="true">${caption}</div>
      <span class="gallery-item-lightbox"></span>
    `;

    const deleteBtn = newItem.querySelector('#delete-${itemId}');
    deleteBtn.addEventListener('click', () => deleteItem(newItem));

    const input = newItem.querySelector('#input-${itemId}');
    input.addEventListener('change', (ev) => handleImageUpload(ev, itemId));

    const editBtn = newItem.querySelector('#edit-${itemId}');
    editBtn.addEventListener('click', () => input.click());

    const lightboxSpan = newItem.querySelector('.gallery-item-lightbox');
    lightboxSpan.addEventListener('click', () => openLightbox(e.target.result));

    gallery.appendChild(newItem);

    fileInput.value = '';
    document.getElementById('new-gallery-caption').value = '';
  };
  reader.readAsDataURL(fileInput.files[0]);
}

function handleImageUpload(event, type) {
  console.log('تحميل صورة:', type);
  const file = event.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function(e) {
      const imgData = e.target.result;
      if (type === 'profile-pic') {
        document.getElementById('profile-pic').src = imgData;
        profilePicUrl = null;
      } else if (type.startsWith('gallery-') || type.startsWith('input-')) {
        const itemNum = type.split('-')[1] || type.split('-')[2];
        const imgEl = document.querySelector(`[data-gallery-item="${itemNum}"] img`) || document.querySelector(`#${type.split('-')[0]}-${itemNum} img`);
        const lightboxSpan = document.querySelector(`[data-gallery-item="${itemNum}"] .gallery-item-lightbox`) || document.querySelector(`#${type.split('-')[0]}-${itemNum} .gallery-item-lightbox`);
        if (imgEl) imgEl.src = imgData;
        if (lightboxSpan) lightboxSpan.addEventListener('click', () => openLightbox(imgData));
      }
    };
    reader.readAsDataURL(file);
  }
}

function openLightbox(src) {
  console.log('فتح lightbox');
  document.getElementById('lightbox-img').src = src;
  document.getElementById('lightbox').classList.add('active');
}

function closeLightbox() {
  console.log('إغلاق lightbox');
  document.getElementById('lightbox').classList.remove('active');
}

function attachButtonListeners() {
  console.log('ربط الأزرار');

  // Save All
  document.getElementById('save-all-btn').addEventListener('click', saveAllData);

  // Basic Info
  document.getElementById('edit-basic-btn').addEventListener('click', () => toggleEdit('basic'));
  document.getElementById('save-basic-btn').addEventListener('click', () => saveEditLocal('basic'));
  document.getElementById('cancel-basic-btn').addEventListener('click', () => cancelEdit('basic'));

  // Edit Buttons
  document.getElementById('edit-profile-btn').addEventListener('click', () => toggleEdit('profile'));
  document.getElementById('edit-experience-btn').addEventListener('click', () => toggleEdit('experience'));
  document.getElementById('edit-gallery-btn').addEventListener('click', () => toggleEdit('gallery'));
  document.getElementById('edit-notes-btn').addEventListener('click', () => toggleEdit('notes'));

  // Profile Pic
  document.getElementById('edit-profile-pic-btn').addEventListener('click', () => toggleEdit('profile-pic'));
  document.getElementById('profile-pic-input').addEventListener('change', (e) => handleImageUpload(e, 'profile-pic'));

  // Add Link
  document.getElementById('add-link-btn').addEventListener('click', addLink);

  // Local Save/Cancel
  document.getElementById('save-profile-btn').addEventListener('click', () => saveEditLocal('profile'));
  document.getElementById('cancel-profile-btn').addEventListener('click', () => cancelEdit('profile'));
  document.getElementById('save-experience-btn').addEventListener('click', () => saveEditLocal('experience'));
  document.getElementById('cancel-experience-btn').addEventListener('click', () => cancelEdit('experience'));
  document.getElementById('save-gallery-btn').addEventListener('click', () => saveEditLocal('gallery'));
  document.getElementById('cancel-gallery-btn').addEventListener('click', () => cancelEdit('gallery'));
  document.getElementById('save-notes-btn').addEventListener('click', () => saveEditLocal('notes'));
  document.getElementById('cancel-notes-btn').addEventListener('click', () => cancelEdit('notes'));

  // Add Experience/Gallery
  document.getElementById('add-experience-btn').addEventListener('click', addExperience);
  document.getElementById('add-gallery-btn').addEventListener('click', addGalleryItem);

  // Lightbox
  document.getElementById('close-lightbox-btn').addEventListener('click', closeLightbox);
  document.getElementById('lightbox').addEventListener('click', (e) => {
    if (e.target.id === 'lightbox') closeLightbox();
  });
}

function attachDynamicListeners() {
  const experienceTimeline = document.getElementById('experience-timeline');
  if (experienceTimeline) {
    experienceTimeline.addEventListener('click', (e) => {
      if (e.target.classList.contains('delete-item-btn')) {
        const item = e.target.closest('.timeline-item');
        if (item) deleteItem(item);
      }
    });
  }

  const galleryGrid = document.getElementById('gallery-grid');
  if (galleryGrid) {
    galleryGrid.addEventListener('click', (e) => {
      if (e.target.classList.contains('delete-item-btn')) {
        const item = e.target.closest('.gallery-item');
        if (item) deleteItem(item);
      }
      if (e.target.classList.contains('edit-gallery-img')) {
        const input = e.target.parentElement.querySelector('input[type="file"]');
        if (input) input.click();
      }
      if (e.target.classList.contains('gallery-item-lightbox') || e.target.dataset.src) {
        const src = e.target.dataset.src || e.target.parentElement.querySelector('img').src;
        openLightbox(src);
      }
    });
  }
}

// Keyboard
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeLightbox();
});

// Load Everything
window.addEventListener('load', () => {
  console.log('صفحة محملة مع قاعدتين');
  loadUserData();
  attachButtonListeners();
  attachDynamicListeners();

  // Animations
  document.querySelectorAll('.profile-card, .experience-section, .gallery-section, .notes-section, .basic-info-section').forEach((el, index) => {
    setTimeout(() => el.style.opacity = '1', index * 100);
  });
});
