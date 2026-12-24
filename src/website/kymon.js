import { historyQuery } from './model.js';

const brand = 'kymon';

async function result(request) {
  const { data, error } = await request;
  if (error) throw new Error(error.code === '23505' ? 'Tên hoặc mã đã được sử dụng trong Kỳ Môn.' : error.message);
  return data;
}

// Only the role granted by the server may enable this workspace.
export async function loadKymonRole(client) {
  try {
    const brands = await result(client.rpc('website_my_brands').abortSignal(AbortSignal.timeout(6000)));
    const role = brands?.find(b => b.id === brand)?.role;
    return ['admin', 'editor', 'viewer'].includes(role) ? role : null;
  } catch (error) {
    console.warn('Không tải được quyền Website Kỳ Môn', error.message);
    throw new Error('Chưa tải được quyền Website Kỳ Môn.');
  }
}

export function createKymonApi(client) {
  const stores = 'website_brand_store_profiles';
  const menus = 'website_brand_menus';
  const scoped = table => client.from(table).select('*').eq('brand_id', brand);
  async function save(table, row, payload) {
    if (row?.brand_id !== brand && (row?.id || row?.brand_id)) {
      throw new Error('Dữ liệu không thuộc Kỳ Môn.');
    }
    const query = row?.id
      ? client.from(table).update(payload).eq('brand_id', brand).eq('id', row.id).eq('version', row.version)
      : client.from(table).insert({ ...payload, brand_id: brand });
    const saved = await result(query.select().maybeSingle());
    if (!saved) throw new Error('Nội dung hoặc quyền của anh đã thay đổi. Tải lại trước khi chỉnh sửa.');
    return saved;
  }
  return {
    brandId: brand,
    loadStores: () => result(scoped(stores).order('updated_at', { ascending: false })),
    loadMenus: () => result(scoped(menus).order('id')),
    saveStore: (row, data) => save(stores, row, { data }),
    createMenu: (id, name) => save(menus, null, { id, name, images: [] }),
    saveMenu: (row, images) => save(menus, row, { images }),
    history: (page = 0, filters = {}) => result(historyQuery(scoped('website_brand_activity'), filters)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).range(page * 30, page * 30 + 30)),
    access: () => result(client.from('website_brand_access').select('email,role').eq('brand_id', brand).order('email')),
    grant: (email, role) => result(client.rpc('website_grant_brand_access', {
      p_brand: brand, p_email: email.trim().toLowerCase(), p_role: role
    })),
    async upload(file, group) {
      const ext = { 'image/jpeg':'jpg', 'image/png':'png', 'image/webp':'webp' }[file.type];
      if (!ext || file.size > 12 * 1024 * 1024 || !/^[a-z][a-z0-9-]{0,39}$/.test(group))
        throw new Error('Kiểm tra nhóm menu và chọn ảnh JPG, PNG hoặc WebP, tối đa 12 MB.');
      const bucket = client.storage.from('website-brand-assets');
      const path = [brand, group, crypto.randomUUID() + '.' + ext].join('/');
      await result(bucket.upload(path, file, { upsert: false, contentType: file.type, cacheControl: '31536000' }));
      return bucket.getPublicUrl(path).data.publicUrl;
    }
  };
}
