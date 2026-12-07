import type {Locale} from '@/lib/locales';
import {getNavigation} from '@/lib/website-data';
import {HeaderClient} from './HeaderClient';
export async function Header({locale,alternatePaths}:{locale:Locale;alternatePaths?:Record<string,string>}){return <HeaderClient locale={locale} alternatePaths={alternatePaths} navigation={await getNavigation()}/>}
