import type { IProject } from '../interfaces/project.interface';
import { supabase } from '../lib/supabase';

export class ProjectService {
    private readonly tbl_name = 'tbl_project';

    async listAllPublished(): Promise<IProject[]> {
        const { data, error } = await supabase
            .from(this.tbl_name)
            .select(
                `
                id,
                description,
                slug,
                name,
                min_area,
                lot_count,
                currency_symbol,
                min_price,
                on_sale,
                offer_price,
                has_water,
                has_electricity,
                has_sewer,
                latitude,
                longitude,
                brochure_link,
                video_link,
                visible_on_site,
                views,
                created_at,
                updated_at,
                images,
                category_id,
                tbl_category(name),
                district_id,
                tbl_districts(name)
                `
            )
            .eq('visible_on_site', true)
            .order('created_at', { ascending: false });

        if (error) throw error;

        return (data ?? []).map((value: any) => {
            const { tbl_category, tbl_districts, ...row } = value;
            return {
                ...row,
                category_name: tbl_category?.name ?? '',
                district_name: tbl_districts?.name ?? '',
            } as IProject;
        });
    }
}
