export type CategoriaItem =
  | 'comida'
  | 'bebidas'
  | 'higiene'
  | 'medicamentos'
  | 'alcohol'
  | 'mascotas'
  | 'otros'

export interface CompraItem {
  descripcion: string
  cantidad: number
  precio_unit: number
  total: number
  categoria: CategoriaItem
}

export interface Compra {
  id: string
  nombre: string
  fecha: string
  total: number
  metodo_pago: string
  email_id: string
  cufe: string
  items: CompraItem[]
  items_count: number
}
